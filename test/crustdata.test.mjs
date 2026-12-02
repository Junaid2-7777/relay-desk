import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { createCompanyLookup } from '../src/crustdata.mjs';
import { createDeskServer } from '../src/server.mjs';

const checkedAt = '2026-12-02T06:40:00.000Z';
const clock = () => new Date(checkedAt);
const airtel = { name: 'Airtel Business', domain: 'airtel.in', website: 'https://www.airtel.in/business/' };
const anotherAirtel = { ...airtel, name: 'Airtel Digital Services Pvt. Ltd.' };
const tataPlay = { name: 'Tata Play Ltd', domain: 'tataplay.com', website: 'https://www.tataplay.com/' };
const tataSky = { ...tataPlay, name: 'Tata Sky Ltd' };

function match(name, domain) {
  return {
    company_data: {
      crustdata_company_id: 475,
      basic_info: { name, primary_domain: domain, website: 'https://different.example/', description: 'provider-text' },
      locations: { headquarters: 'provider-location' }
    }
  };
}

function matchedOn(domain, matches) {
  return Response.json([{ matched_on: domain, match_type: 'domain', matches }]);
}

test('Crustdata sees only a registered exact domain and Relay returns its bounded public company names', async () => {
  let calls = 0;
  const companyLookup = createCompanyLookup({
    apiKey: 'test-secret', clock,
    async fetchImpl(endpoint, request) {
      calls++;
      assert.equal(endpoint, 'https://api.crustdata.com/company/identify');
      assert.equal(request.method, 'POST');
      assert.equal(request.redirect, 'error');
      assert.equal(request.headers['x-api-version'], '2025-11-01');
      assert.equal(request.headers.authorization, 'Bearer test-secret');
      assert.deepEqual(JSON.parse(request.body), { domains: ['airtel.in'], exact_match: true });
      return matchedOn('airtel.in', [
        match('Airtel Business', 'airtel.in'),
        match('Airtel Payments Bank', 'airtelpayments.bank.in'),
        match('Airtel Business', 'unrelated.example'),
        match(anotherAirtel.name, 'airtel.in'),
        match('airtel business', 'airtel.in'),
        match('<script>alert()</script>', 'airtel.in'),
        match('Corporate\u202e', 'airtel.in'),
        match('W'.repeat(101), 'airtel.in')
      ]);
    }
  });
  await assert.rejects(companyLookup.check('unrelated.example'), /registered practice company/);
  assert.equal(calls, 0);
  assert.deepEqual(await companyLookup.check('airtel'), {
    mode: 'crustdata', optionId: 'airtel', status: 'matched', checkedAt, candidates: [airtel, anotherAirtel]
  });
  assert.equal(calls, 1);
});

test('at most five distinct company names retain the provider ranking', async () => {
  const names = Array.from({ length: 7 }, (_, i) => `कंपनी ${i + 1}`);
  const companyLookup = createCompanyLookup({
    apiKey: 'test-secret', clock,
    fetchImpl: async () => matchedOn('airtel.in', names.map(name => match(name, 'airtel.in')))
  });
  assert.deepEqual((await companyLookup.check('airtel')).candidates.map(result => result.name), names.slice(0, 5));
});

test('the two eligible names remain separate in live and labeled local replay', async () => {
  const replay = createCompanyLookup({ apiKey: '', clock, fetchImpl: async () => { throw new Error('Unused'); } });
  assert.equal(replay.mode, 'replay');
  assert.throws(() => { replay.options[0].label = 'Different scope'; });
  assert.deepEqual(await replay.check('tata-play'), {
    mode: 'replay', optionId: 'tata-play', status: 'matched', checkedAt, candidates: [tataPlay, tataSky]
  });
  const live = createCompanyLookup({
    apiKey: 'test-secret', clock,
    fetchImpl: async () => matchedOn('tataplay.com', [match('Tata Play Ltd', 'tataplay.com'), match('Tata Sky Ltd', 'tataplay.com')])
  });
  assert.deepEqual((await live.check('tata-play')).candidates, [tataPlay, tataSky]);
});

test('the lookup separates no match from malformed, oversized and unavailable responses', async () => {
  for (const [expected, makeResponse] of [
    ['no-match', () => new Response('', { status: 404 })],
    ['no-match', () => matchedOn('airtel.in', [])],
    ['no-match', () => matchedOn('airtel.in', [match('Airtel Payments Bank', 'airtelpayments.bank.in')])],
    ['unavailable', () => matchedOn('unrelated.example', [match('Airtel Business', 'airtel.in')])],
    ['unavailable', () => matchedOn('airtel.in', [{}])],
    ['unavailable', () => Response.json('too large'.repeat(20_000))],
    ['unavailable', () => new Response('provider-body', { status: 402 })],
    ['unavailable', () => { throw new Error('Bearer test-secret'); }]
  ]) {
    const companyLookup = createCompanyLookup({ apiKey: 'test-secret', clock, fetchImpl: async () => makeResponse() });
    assert.deepEqual(await companyLookup.check('airtel'), {
      mode: 'crustdata', optionId: 'airtel', status: expected, checkedAt, candidates: []
    });
  }
});

async function openDesk(t, settings) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-company-lookup-'));
  const server = createDeskServer({ dataDir, clock, ...settings });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    await closed;
    await rm(dataDir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const { deskContext } = await (await fetch(base + '/api/desk')).json();
  async function request(path, body, context = deskContext) {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(context && { 'X-Relay-Desk': context })
      },
      body: body && JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
  }
  return { request, server };
}

test('one in-flight public-company read is shared and leaves the desk and issuer untouched', async t => {
  let reads = 0;
  const started = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const companyLookup = createCompanyLookup({
    apiKey: 'test-secret', clock,
    async fetchImpl() {
      reads++;
      started.resolve();
      await finish.promise;
      return matchedOn('airtel.in', [match('Airtel Business', 'airtel.in')]);
    }
  });
  const { request, server } = await openDesk(t, { householdMode: true, reset: true, warm: false, companyLookup });
  const privateDesk = await openDesk(t, { companyLookup });
  const path = '/api/practice/company-lookup';
  const body = { optionId: 'airtel' };
  const before = await request('/api/inspect');
  const issuerBefore = await request('/api/fixture/bill');
  assert.deepEqual((await request('/api/practice/sources')).data.companyLookup, {
    mode: 'crustdata', options: companyLookup.options
  });
  assert.equal((await privateDesk.request(path, body)).status, 404);
  assert.equal((await request(path, body, '')).status, 409);
  assert.equal((await request(path, body, 'stale-desk')).status, 409);
  assert.equal((await request(path, { optionId: 'unknown' })).status, 400);
  assert.equal((await request(path, { ...body, note: 'keep local' })).status, 400);
  assert.equal(reads, 0);

  const first = request(path, body);
  await started.promise;
  const arriving = once(server, 'request');
  const second = request(path, body);
  const [incoming] = await arriving;
  if (!incoming.readableEnded) await once(incoming, 'end');
  await setImmediate();
  finish.resolve();
  const results = await Promise.all([first, second]);
  for (const result of results) {
    assert.deepEqual(result, { status: 200, data: {
      mode: 'crustdata', optionId: 'airtel', status: 'matched', checkedAt, candidates: [airtel]
    } });
  }
  assert.equal(reads, 1);
  assert.deepEqual(await request('/api/inspect'), before);
  assert.deepEqual(await request('/api/fixture/bill'), issuerBefore);
});

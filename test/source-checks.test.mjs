import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { districtProof, districtSource } from '../src/notice-evidence.mjs';
import { createPublicNoticeReader } from '../src/olostep.mjs';
import { openReceiptFixture } from '../src/receipt-fixture.mjs';
import { createDeskServer } from '../src/server.mjs';

const clock = () => new Date('2026-11-23T03:30:00Z');

async function open(t, { port = 0, ...settings }) {
  const dataDir = settings.dataDir ?? await mkdtemp(join(tmpdir(), 'relay-source-checks-'));
  const server = createDeskServer({ dataDir, clock, ...settings });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  async function close() {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
  t.after(async () => {
    await close();
    if (!settings.dataDir) await rm(dataDir, { recursive: true, force: true });
  });
  const root = `http://127.0.0.1:${server.address().port}`;
  const { deskContext } = await (await fetch(root + '/api/desk', { headers: { Connection: 'close' } })).json();
  async function request(path, { body, context = deskContext } = {}) {
    const response = await fetch(root + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Connection: 'close',
        ...(body && { 'Content-Type': 'application/json' }),
        ...(context && { 'X-Relay-Desk': context })
      },
      body: body && JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
  }
  return Object.assign(request, { close, deskContext, server });
}

test('source checks are practice-only and do not change errands, grants or provider records', async t => {
  const practice = await open(t, { householdMode: true, reset: true, warm: false });
  const privateDesk = await open(t, {});
  const path = '/api/practice/sources';
  const noticePath = '/api/practice/public-notice';
  const sitePath = '/api/errands/demo-visit/equipment-connection';
  assert.equal((await privateDesk(path)).status, 404);
  assert.equal((await privateDesk(noticePath, { body: { sourceId: 'pib-2317657', mode: 'replay' } })).status, 404);
  assert.equal((await privateDesk(sitePath, { body: {} })).status, 404);
  assert.equal((await practice(path, { context: '' })).status, 409);
  assert.equal((await practice(sitePath, { context: 'different-desk', body: {} })).status, 409);

  const before = await practice('/api/inspect');
  const nativeVisit = await practice('/api/fixture/visit');
  const { data: config } = await practice(path);
  assert.equal(config.notices.mode, 'replay');
  assert.equal(config.siteReadiness.mode, 'replay');
  assert.deepEqual(config.notices.sources.map(source => source.id), ['pib-2317657', 'pib-2330936']);
  assert.deepEqual(config.notices.lastConfirmed, []);
  assert.equal((await practice(noticePath, { body: { sourceId: 'https://example.net/', mode: 'replay' } })).status, 400);
  assert.equal((await practice(noticePath, { body: { sourceId: 'pib-2317657', mode: 'replay', note: 'Keep local' } })).status, 400);
  assert.equal((await practice(noticePath, { body: { sourceId: 'pib-2317657', mode: 'unknown' } })).status, 400);
  assert.equal((await practice(sitePath, { body: { twin: 'different-twin' } })).status, 400);
  const checks = await Promise.all(config.notices.sources.map(({ id: sourceId }) =>
    practice(noticePath, { body: { sourceId, mode: config.notices.mode } })));
  assert.deepEqual(checks.map(({ status, data }) => [status, data.mode, data.deadline]), [
    [200, 'replay', '2026-11-30'],
    [200, 'replay', '2026-12-15']
  ]);
  const site = await practice(sitePath, { body: {} });
  assert.equal(site.status, 200);
  assert.equal(site.data.mode, 'replay');
  assert.equal((await practice('/api/errands/unrelated-visit/equipment-connection', { body: {} })).status, 404);
  assert.deepEqual(await practice('/api/inspect'), before);
  assert.deepEqual(await practice('/api/fixture/visit'), nativeVisit);
});

test('a saved public notice gives the same application a next check, while only district proof completes it', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-scholarship-flow-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const start = reset => open(t, { dataDir, householdMode: true, reset, warm: false });
  const noticePath = '/api/practice/public-notice';
  const followupPath = '/api/practice/scholarship-followup';
  let practice = await start(true);
  const { data: older } = await practice(noticePath, { body: { sourceId: 'pib-2317657', mode: 'replay' } });
  const { data: newer } = await practice(noticePath, { body: { sourceId: 'pib-2330936', mode: 'replay' } });
  const beforeSave = (await practice('/api/inspect')).data;
  await practice.close();

  practice = await start(false);
  const { data: config } = await practice('/api/practice/sources');
  assert.deepEqual(config.notices.checks.map(row => row.id).sort(), [older.id, newer.id].sort());
  assert.deepEqual(config.notices.lastConfirmed, [older, newer]);
  const body = { noticeId: newer.id, subject: 'nmmss-204', checkDate: '2026-12-12', requestId: randomUUID() };
  assert.equal((await practice(followupPath, { body: { ...body, noticeId: older.id } })).status, 409);
  assert.equal((await practice(followupPath, { body: { ...body, subject: 'Use my personal name' } })).status, 400);
  const saved = await practice(followupPath, { body });
  assert.equal(saved.status, 201);
  assert.equal(saved.data.id, body.requestId);
  assert.equal(saved.data.status, 'open');
  assert.equal(saved.data.owner, districtSource.label);
  assert.equal(saved.data.checkDate, '2026-12-12');
  assert.equal(saved.data.publicNotice.deadline, '2026-12-15');
  assert.deepEqual(saved.data.publicNotice, newer);
  assert.deepEqual(saved.data.grants, {});
  assert.deepEqual(saved.data.evidence, []);
  assert.deepEqual(await practice(followupPath, { body }), saved);
  assert.equal((await practice(followupPath, { body: { ...body, subject: 'nmmss-205' } })).status, 409);
  assert.equal((await practice(`/api/errands/${saved.data.id}/setup`, { body: {
    capability: 'receipt', ...districtProof, issuer: 'library-practice', subject: 'nmmss-204', revision: saved.data.revision
  } })).status, 409);
  const afterSave = (await practice('/api/inspect')).data;
  assert.deepEqual(afterSave.errands.filter(row => row.id !== saved.data.id), beforeSave.errands);
  assert.deepEqual(afterSave.grants, beforeSave.grants);
  assert.deepEqual((await practice('/api/fixture/receipt')).data.reads, []);

  const operator = openReceiptFixture({ dataDir, clock });
  try {
    const base = { subject: body.subject, ...districtProof, occurredAt: clock().toISOString() };
    operator.putSource({ issuer: 'school-practice', label: 'Practice school' });
    operator.putReceipt({ ...base, issuer: 'school-practice', id: 'school-204' });
    operator.putReceipt({ ...base, subject: 'nmmss-999', issuer: districtSource.issuer, id: 'district-999' });
    const check = async () => {
      const result = await practice('/api/checkpoint', { body: {} });
      assert.equal(result.status, 200);
      return result.data.errands.find(row => row.id === saved.data.id);
    };
    const ungranted = await check();
    assert.equal(ungranted.status, 'open');
    assert.deepEqual(operator.inspect().reads, []);
    await practice.close();
    practice = await start(false);
    const reopened = (await practice('/api/desk')).data.errands.find(row => row.id === body.requestId);
    assert.equal(reopened.checkDate, body.checkDate);
    assert.deepEqual(reopened.publicNotice, newer);
    const consent = await practice(`/api/errands/${reopened.id}/household-access`, { body: {
      operation: 'receipt', choice: 'allowed', revision: reopened.revision
    } });
    assert.equal(consent.status, 200);
    assert.equal((await check()).status, 'open');
    assert.deepEqual(operator.inspect().reads, [{ issuer: districtSource.issuer, subject: body.subject, checkedAt: clock().toISOString() }]);

    const second = await practice(followupPath, { body: {
      ...body, requestId: randomUUID(), subject: 'nmmss-205', checkDate: '2026-12-14'
    } });
    assert.equal(second.status, 201);
    const secondConsent = await practice(`/api/errands/${second.data.id}/household-access`, { body: {
      operation: 'receipt', choice: 'allowed', revision: second.data.revision
    } });
    assert.equal(secondConsent.status, 200);
    operator.putReceipt({ ...base, issuer: districtSource.issuer, id: 'district-204' });
    const verified = await check();
    assert.equal(verified.id, body.requestId);
    assert.equal(verified.status, 'verified');
    assert.equal(verified.receiptProof.id, 'district-204');
    assert.deepEqual(verified.publicNotice, newer);
    const stillOpen = (await practice('/api/desk')).data.errands.find(row => row.id === second.data.id);
    assert.equal(stillOpen.publicNotice.deadline, verified.publicNotice.deadline);
    assert.equal(stillOpen.checkDate, '2026-12-14');
    assert.equal(stillOpen.status, 'open');
    assert.equal(stillOpen.issue, 'receipt-pending');
    assert.equal(stillOpen.receiptProof, null);
    assert.equal(stillOpen.receiptCheck.checkedAt, clock().toISOString());
  } finally {
    operator.close();
    await practice.close();
  }
  practice = await start(true);
  const resetNotices = (await practice('/api/practice/sources')).data.notices;
  assert.deepEqual(resetNotices.checks, []);
  assert.deepEqual(resetNotices.lastConfirmed, []);
  assert.equal((await practice(followupPath, { body })).status, 409);
  assert.ok(!(await practice('/api/desk')).data.errands.some(row => row.id === body.requestId));
  await practice.close();
});

test('a mode change on the same desk and port blocks stale checks before dispatch', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-notice-mode-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const base = createPublicNoticeReader({ apiKey: '', clock });
  let replayReads = 0;
  let liveReads = 0;
  const replay = {
    ...base,
    async check(sourceId) {
      replayReads += 1;
      return base.check(sourceId);
    }
  };
  const live = {
    ...base, mode: 'olostep',
    async check(sourceId) {
      liveReads += 1;
      return { ...await base.check(sourceId), mode: 'olostep' };
    }
  };
  const sourceId = 'pib-2330936';
  const noticePath = '/api/practice/public-notice';
  const changed = {
    status: 409, data: { error: 'The public notice mode changed. Reload the desk before checking the notices.',
      code: 'notice-mode-changed' }
  };
  const practice = await open(t, { dataDir, householdMode: true, reset: true, notices: replay });
  const port = practice.server.address().port;
  const { data: archived } = await practice(noticePath, { body: { sourceId, mode: 'replay' } });
  assert.equal(replayReads, 1);
  await practice.close();
  const connected = await open(t, { dataDir, port, householdMode: true, notices: live });
  assert.equal(connected.deskContext, practice.deskContext);
  assert.deepEqual(await practice(noticePath, { body: { sourceId, mode: 'replay' } }), changed);
  assert.deepEqual(await practice(noticePath, { body: { sourceId } }), changed);
  assert.equal(liveReads, 0);
  const empty = (await connected('/api/practice/sources')).data.notices;
  assert.deepEqual(empty.checks, []);
  assert.deepEqual(empty.lastConfirmed, []);
  assert.equal((await connected('/api/practice/scholarship-followup', { body: {
    noticeId: archived.id, subject: 'nmmss-204', checkDate: '2026-12-12', requestId: randomUUID()
  } })).status, 409);
  const { data: retrieved } = await connected(noticePath, { body: { sourceId, mode: 'olostep' } });
  assert.equal(liveReads, 1);
  assert.equal(retrieved.mode, 'olostep');
  assert.notEqual(retrieved.id, archived.id);
  const recent = (await connected('/api/practice/sources')).data.notices;
  assert.deepEqual(recent.checks, [retrieved]);
  assert.deepEqual(recent.lastConfirmed, [retrieved]);
  await connected.close();

  const disconnected = await open(t, { dataDir, port, householdMode: true, notices: replay });
  assert.equal(disconnected.deskContext, connected.deskContext);
  assert.deepEqual(await connected(noticePath, { body: { sourceId, mode: 'olostep' } }), changed);
  assert.equal(replayReads, 1);
  const archive = (await disconnected('/api/practice/sources')).data.notices;
  assert.deepEqual(archive.checks, [archived]);
  assert.deepEqual(archive.lastConfirmed, [archived]);
  assert.deepEqual(await disconnected(noticePath, { body: { sourceId, mode: 'replay' } }), { status: 200, data: archived });
  assert.equal(replayReads, 2);
  await disconnected.close();
});

test('new follow-ups require current evidence while a completed save can be replayed exactly', async t => {
  const replay = createPublicNoticeReader({ apiKey: '', clock });
  let needsReview = false;
  const notices = {
    ...replay,
    async check(sourceId) {
      const result = await replay.check(sourceId);
      return needsReview ? { ...result, deadline: null, quote: null, status: 'needs-review' } : result;
    }
  };
  const practice = await open(t, { householdMode: true, reset: true, notices });
  const check = () => practice('/api/practice/public-notice', { body: { sourceId: 'pib-2330936', mode: 'replay' } });
  const { data: first } = await check();
  const body = { noticeId: first.id, subject: 'nmmss-204', checkDate: '2026-12-12', requestId: randomUUID() };
  const save = body => practice('/api/practice/scholarship-followup', { body });
  const original = await save(body);
  assert.equal(original.status, 201);
  needsReview = true;
  const review = (await check()).data;
  assert.equal(review.status, 'needs-review');
  const { checks, lastConfirmed } = (await practice('/api/practice/sources')).data.notices;
  assert.deepEqual(checks, [review]);
  assert.deepEqual(lastConfirmed, [first]);
  const blocked = await save({ ...body, requestId: randomUUID() });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.code, 'notice-evidence-changed');
  assert.deepEqual(await save(body), original);
});

test('a live notice outage persists across restart and gates new follow-ups until a successful check', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-notice-outage-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const replay = createPublicNoticeReader({ apiKey: '', clock });
  const sourceId = 'pib-2330936';
  const source = replay.sources.find(source => source.id === sourceId);
  let outageStatus;
  const notices = {
    ...replay, mode: 'olostep',
    async check(sourceId) {
      if (outageStatus) throw Object.assign(new Error('private provider response'), { status: outageStatus });
      return { ...await replay.check(sourceId), mode: 'olostep' };
    }
  };
  const start = (reset, provider = notices) => open(t, { dataDir, householdMode: true, reset, warm: false, notices: provider });
  let practice = await start(true);
  const check = () => practice('/api/practice/public-notice', { body: { sourceId, mode: 'olostep' } });
  const save = body => practice('/api/practice/scholarship-followup', { body });
  const current = async client => (await client('/api/practice/sources')).data.notices;
  try {
    const retrieved = await check();
    assert.equal(retrieved.status, 200);
    const body = { noticeId: retrieved.data.id, subject: 'nmmss-204', checkDate: '2026-12-12', requestId: randomUUID() };
    const pinned = await save(body);
    assert.equal(pinned.status, 201);
    assert.deepEqual(pinned.data.publicNotice, retrieved.data);

    for (const [status, error] of [
      [502, 'Olostep could not retrieve this notice.'],
      [504, 'Olostep timed out.']
    ]) {
      outageStatus = status;
      assert.deepEqual(await check(), { status, data: { error, code: 'public-notice-unavailable' } });
    }
    const down = await current(practice);
    const [recent] = down.checks;
    assert.deepEqual(down.lastConfirmed, [retrieved.data]);
    const { id, ...attempt } = recent;
    assert.match(id, /^[\da-f]{64}$/u);
    assert.notEqual(id, retrieved.data.id);
    assert.deepEqual(attempt, {
      sourceId, title: source.title, issuer: source.issuer, publishedOn: source.publishedOn, url: source.url,
      mode: 'olostep', checkedAt: clock().toISOString(), stage: 'district', status: 'unavailable', deadline: null, quote: null
    });
    await practice.close();

    practice = await start(false, replay);
    const archive = await current(practice);
    assert.deepEqual(archive.checks, []);
    assert.deepEqual(archive.lastConfirmed, []);
    await practice.close();
    practice = await start(false);
    assert.deepEqual(await current(practice), down);
    const fresh = { ...body, subject: 'nmmss-205', requestId: randomUUID() };
    assert.deepEqual(await save(fresh), {
      status: 409, data: { error: 'A newer check changed the evidence. Compare the notices again before saving.',
        code: 'notice-evidence-changed' }
    });
    assert.deepEqual(await save(body), pinned);
    const { data: { errands } } = await practice('/api/desk');
    assert.deepEqual(errands.find(row => row.id === body.requestId).publicNotice, retrieved.data);
    assert.ok(!errands.some(row => row.id === fresh.requestId));

    outageStatus = undefined;
    assert.deepEqual(await check(), retrieved);
    const restored = await current(practice);
    assert.deepEqual(restored.checks, [retrieved.data]);
    assert.deepEqual(restored.lastConfirmed, [retrieved.data]);
    assert.equal((await save(fresh)).status, 201);
    await practice.close();
    practice = await start(true);
    const reset = await current(practice);
    assert.deepEqual(reset.checks, []);
    assert.deepEqual(reset.lastConfirmed, []);
  } finally {
    await practice.close();
  }
});

test('overlapping requests for the same live notice share one read and a later request checks again', async t => {
  const replay = createPublicNoticeReader({ apiKey: '', clock });
  const entered = Promise.withResolvers();
  const continueRead = Promise.withResolvers();
  let calls = 0;
  const notices = {
    ...replay, mode: 'olostep',
    async check(sourceId) {
      calls += 1;
      entered.resolve();
      await continueRead.promise;
      return { ...await replay.check(sourceId), mode: 'olostep' };
    }
  };
  const practice = await open(t, { householdMode: true, reset: true, notices });
  const check = () => practice('/api/practice/public-notice', { body: { sourceId: 'pib-2330936', mode: 'olostep' } });
  const first = check();
  await entered.promise;
  const received = once(practice.server, 'request');
  const overlapping = check();
  try {
    const [request] = await received;
    if (!request.readableEnded) await once(request, 'end');
    await setImmediate();
  } finally {
    continueRead.resolve();
  }
  const [a, b] = await Promise.all([first, overlapping]);
  assert.equal(calls, 1);
  assert.equal(a.status, 200);
  assert.deepEqual(b, a);
  assert.deepEqual(await check(), a);
  assert.equal(calls, 2);
});

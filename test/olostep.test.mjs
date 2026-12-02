import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicNoticeReader } from '../src/olostep.mjs';

const clock = () => new Date('2026-12-02T06:40:00Z');
const id = 'pib-2330936';
const { sources } = createPublicNoticeReader({ apiKey: '' });
const url = sources.find(source => source.id === id).url;
const scope = 'Ministry of Education · NMMSS · academic year 2026-27';
const line = 'District Nodal Officer (L2) Verification\n\nDecember 15, 2026';
const passage = `${scope}\n${line}\n(Release ID: 2330936)`;
const scrape = text_content => ({
  object: 'scrape', url,
  result: { text_content, page_metadata: { status_code: 200 } }
});
function readResponse(value) {
  return createPublicNoticeReader({
    apiKey: 'fixture-key', clock, fetchImpl: async () => Response.json(value)
  }).check(id);
}

test('archived editions reproduce different public dates without network access or case proof', async () => {
  const reader = createPublicNoticeReader({ apiKey: '', clock, fetchImpl: assert.fail });
  const deadlines = [];
  const instituteDeadlines = [];
  for (const source of reader.sources) {
    const result = await reader.check(source.id);
    assert.equal(result.sourceId, source.id);
    assert.equal(result.url, source.url);
    assert.equal(result.mode, 'replay');
    assert.equal(result.status, 'found');
    assert.equal(result.stage, 'district');
    assert.equal(result.checkedAt, clock().toISOString());
    assert.match(result.quote, /^District Nodal Officer/);
    deadlines.push(result.deadline);
    assert.equal(result.institute.status, 'found');
    assert.match(result.institute.quote, /^Institute Nodal Officer/);
    instituteDeadlines.push(result.institute.deadline);
  }
  assert.deepEqual(deadlines, ['2026-11-30', '2026-12-15']);
  assert.deepEqual(instituteDeadlines, ['2026-11-15', '2026-11-30']);
});

test('the institute row has its own verbatim proof and can corroborate a recap with a shared year', async () => {
  const instituteRow = 'Institute Nodal Officer (L1) Verification\n\nNovember 30, 2026';
  const content = `${passage}\n${instituteRow}\nInstitute Nodal Officer (L1) by November 30 and District Nodal Officer (L2) by December 15, 2026.`;
  const result = await readResponse(scrape(content));
  assert.deepEqual(result.institute, { status: 'found', deadline: '2026-11-30', quote: instituteRow });
  assert.equal(result.quote, line);
  assert.equal(result.deadline, '2026-12-15');
});

test('the two stages abstain independently when their wording is missing or contradictory', async () => {
  const instituteRow = 'Institute Nodal Officer (L1) Verification November 30, 2026';
  for (const institute of [
    'Institute Nodal Officer (L1) by November 30, 2026.',
    `${instituteRow}\nInstitute Nodal Officer (L1) by November 29 and District Nodal Officer (L2) by December 15, 2026.`,
    `${instituteRow}\nInstitute Nodal Officer (L1) by November 30, 2025.`,
    instituteRow.replace('November 30', 'October 30'),
    instituteRow.replace('November 30', 'November 31'),
    instituteRow.replace('30, 2026', '30, 2026 or December 1, 2026')
  ]) {
    const result = await readResponse(scrape(`${passage}\n${institute}`));
    assert.deepEqual(result.institute, { status: 'needs-review', deadline: null, quote: null });
    assert.equal(result.status, 'found');
    assert.equal(result.deadline, '2026-12-15');
  }
  const ambiguousDistrict = await readResponse(scrape(
    `${passage}\n${instituteRow}\nDistrict Nodal Officer (L2) by December 17, 2026.`
  ));
  assert.equal(ambiguousDistrict.status, 'needs-review');
  assert.equal(ambiguousDistrict.institute.deadline, '2026-11-30');
});

test('a second date joined to a deadline leaves that stage needing review', async () => {
  const institute = 'Institute Nodal Officer (L1) Verification November 30, 2026';
  for (const suffix of [' and December 17, 2026', ', December 17, 2026', ', and December 17, 2026']) {
    const result = await readResponse(scrape(`${passage.replace(line, line + suffix)}\n${institute}`));
    assert.equal(result.status, 'needs-review');
    assert.equal(result.deadline, null);
    assert.equal(result.quote, null);
    assert.deepEqual(result.institute, { status: 'found', deadline: '2026-11-30', quote: institute });
  }
});

test('only registered published editions can trigger a scrape', async () => {
  const reader = createPublicNoticeReader({
    apiKey: 'fixture-key', clock: () => new Date('2026-10-15T00:00:00Z'), fetchImpl: assert.fail
  });
  for (const input of ['https://example.invalid', { id, note: 'private note' }, 'toString']) {
    await assert.rejects(reader.check(input), { status: 400 });
  }
  await assert.rejects(reader.check(id), { status: 409 });
  assert.throws(() => { reader.sources[1].url = 'https://example.invalid'; });
});

test('live request sends only the selected URL and format, and preserves the exact source passage', async () => {
  let calls = 0;
  const reader = createPublicNoticeReader({
    apiKey: 'fixture-key', clock,
    async fetchImpl(endpoint, options) {
      calls++;
      assert.equal(endpoint, 'https://api.olostep.com/v1/scrapes');
      assert.equal(options.headers.authorization, 'Bearer fixture-key');
      assert.equal(options.method, 'POST');
      assert.equal(options.redirect, 'error');
      assert.deepEqual(JSON.parse(options.body), { url_to_scrape: url, formats: ['text'] });
      return Response.json(scrape(`${passage}\n${line}\nDistrict Nodal Officer (L2) by December 15, 2026.`));
    }
  });
  const result = await reader.check(id);
  assert.equal(calls, 1);
  assert.equal(result.mode, 'olostep');
  assert.equal(result.status, 'found');
  assert.equal(result.quote, line);
  assert.equal(result.deadline, '2026-12-15');
  const documented = scrape(passage.replace('December 15', 'December 18'));
  delete documented.url;
  documented.url_to_scrape = url;
  assert.equal((await readResponse(documented)).deadline, '2026-12-18');
});

test('wrong scheme, edition, academic year, conflicting or malformed dates require review', async () => {
  for (const content of [
    passage.replace('NMMSS', 'CSSS'), passage.replace('Ministry of Education', 'Example source'),
    passage.replace('academic year 2026-27', 'academic year 2025-26'), passage.replace('2330936', '2317657'),
    passage.replace('District', 'Institute'), passage.replace('December 15', 'November 31'),
    passage.replace('December 15, 2026', 'December 15, 2026 or December 16, 2026'),
    passage + '\nDistrict Nodal Officer (L2) by December 17, 2026.',
    passage + '\nDistrict Nodal Officer (L2) Verification pending',
    passage.replace(line, 'A forwarded message said that the household case is approved.')
  ]) {
    const result = await readResponse(scrape(content));
    assert.equal(result.mode, 'olostep');
    assert.equal(result.status, 'needs-review');
    assert.equal(result.quote, null);
    assert.equal(result.deadline, null);
  }
});

test('wrong source and failed or oversized provider responses keep private details out of errors', async () => {
  const wrong = { ...scrape(passage), url_to_scrape: url + '&other=example' };
  const unavailable = scrape(passage);
  unavailable.result.page_metadata.status_code = 404;
  for (const makeResponse of [
    () => Response.json(wrong), () => Response.json(unavailable),
    () => Response.json(scrape('a'.repeat(513 * 1024))),
    () => new Response('fixture-secret', { status: 401 }), () => { throw new Error('fixture-secret'); }
  ]) {
    const reader = createPublicNoticeReader({ apiKey: 'fixture-secret', clock, fetchImpl: makeResponse });
    await assert.rejects(reader.check(id), error => error.status === 502 && !error.message.includes('fixture-secret'));
  }
});

test('an Olostep scrape timeout is reported distinctly and only a new check makes a new request', async () => {
  let calls = 0;
  const reader = createPublicNoticeReader({
    apiKey: 'fixture-key', clock,
    async fetchImpl() {
      calls++;
      if (calls > 1) return Response.json(scrape(passage));
      return Response.json({ error: { code: 'scrape_poll_timeout', message: 'fixture-private-response' } }, { status: 504 });
    }
  });
  await assert.rejects(reader.check(id), { status: 504, message: 'Olostep timed out while checking this notice.' });
  assert.equal(calls, 1);
  const result = await reader.check(id);
  assert.equal(calls, 2);
  assert.equal(result.deadline, '2026-12-15');
  assert.equal(result.quote, line);
});

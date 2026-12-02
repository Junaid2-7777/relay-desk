import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createPublicNoticeReader } from '../src/olostep.mjs';

const input = new URL('../fixtures/scholarship/olostep-benchmark.json', import.meta.url);
const clock = () => new Date('2026-12-02T06:40:00Z');
const registry = createPublicNoticeReader({ apiKey: '' }).sources;

async function run({ id, edition, replace, append, failure, expected }) {
  const source = registry.find(notice => notice.id === edition.source);
  if (!source) throw new Error(`Unknown benchmark release for ${id}.`);
  let content = edition.lines.join('\n');
  for (const [before, after] of replace ?? []) {
    if (!content.includes(before)) throw new Error(`Unmatched benchmark edit for ${id}.`);
    content = content.replace(before, after);
  }
  if (append) content += `\n${append}`;
  let calls = 0;
  let scoped = true;
  const reader = createPublicNoticeReader({
    apiKey: 'synthetic-benchmark', clock,
    async fetchImpl(endpoint, options) {
      calls++;
      const body = JSON.parse(options.body);
      scoped &&= endpoint === 'https://api.olostep.com/v1/scrapes' &&
        options.method === 'POST' && options.redirect === 'error' &&
        body.url_to_scrape === source.url && Object.keys(body).length === 2 &&
        Array.isArray(body.formats) && body.formats.length === 1 && body.formats[0] === 'text';
      if (failure === 'unavailable') return new Response(null, { status: 503 });
      return Response.json({
        object: 'scrape',
        url: failure === 'different-url' ? 'https://example.test/substituted-release' : source.url,
        result: { text_content: content, page_metadata: { status_code: 200 } }
      });
    }
  });
  let observed;
  let proofMatchesStage = true;
  try {
    const result = await reader.check(source.id);
    observed = { http: 200, institute: result.institute?.deadline ?? null, district: result.deadline };
    proofMatchesStage = (!observed.institute || /Institute Nodal Officer\s+\(L1\)/iu.test(result.institute.quote)) &&
      (!observed.district || /District Nodal Officer\s+\(L2\)/iu.test(result.quote)) &&
      result.institute?.status === (observed.institute ? 'found' : 'needs-review') &&
      result.status === (observed.district ? 'found' : 'needs-review');
  } catch (error) {
    observed = { http: error.status ?? 500, institute: null, district: null };
  }
  const passed = calls === 1 && scoped && proofMatchesStage &&
    Object.entries(expected).every(([field, value]) => observed[field] === value);
  return { id, expected, observed, requests: calls, scoped, proofMatchesStage, passed };
}

async function main() {
  if (process.argv.length > 2) throw new Error('Usage: node scripts/benchmark-notices.mjs');
  const raw = await readFile(input);
  const { version, editions, cases } = JSON.parse(raw);
  if (version !== 1 || new Set(cases.map(({ id }) => id)).size !== cases.length) {
    throw new Error('The benchmark fixture needs version 1 and unique case IDs.');
  }
  const results = [];
  for (const { edition, ...scenario } of cases) {
    results.push(await run({ ...scenario, edition: editions[edition] }));
  }
  const passed = results.filter(result => result.passed).length;
  const unsupportedDates = results.reduce((total, { expected, observed }) =>
    total + ['institute', 'district'].filter(stage => observed[stage] !== null && observed[stage] !== expected[stage]).length, 0);
  console.log(JSON.stringify({
    mode: 'authored-synthetic-olostep-responses',
    sha256: createHash('sha256').update(raw).digest('hex'),
    cases: results.length, passed, unsupportedDates, externalRequests: 0, results
  }, null, 2));
  process.exitCode = Number(passed !== results.length);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

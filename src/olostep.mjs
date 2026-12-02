import { kolkataDay } from '../shared/evidence-time.mjs';

const issuer = 'Ministry of Education';
const sources = Object.freeze([
  Object.freeze({
    id: 'pib-2317657', title: 'NMMSS verification schedule · 1 October',
    issuer, publishedOn: '2026-10-01',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2317657&lang=1&reg=3'
  }),
  Object.freeze({
    id: 'pib-2330936', title: 'NMMSS verification schedule · 31 October',
    issuer, publishedOn: '2026-10-31',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330936&lang=1&reg=1'
  })
]);

// Small offline excerpts with the same page identity and district row as each public release.
const archivedRows = {
  'pib-2317657': [
    'Institute Nodal Officer (L1) Verification November 15, 2026',
    'District Nodal Officer (L2) Verification November 30, 2026'
  ],
  'pib-2330936': [
    'Institute Nodal Officer (L1) Verification November 30, 2026',
    'District Nodal Officer (L2) Verification December 15, 2026'
  ]
};
const stagePatterns = {
  institute: /\bInstitute\s+Nodal\s+Officer\s+\(L1\)\s+(Verification|by)\s+/giu,
  district: /\bDistrict\s+Nodal\s+Officer\s+\(L2\)\s+(Verification|by)\s+/giu
};
const months = 'January February March April May June July August September October November December'.split(' ');
const joinedDate = new RegExp(`^\\s*(?:,\\s*(?:and\\s+)?|and\\s+)(?:${months.join('|')})\\s+\\d{1,2}\\b`, 'iu');
const maximumBytes = 512 * 1024;

class PublicNoticeError extends Error {}

function noticeError(status, message) {
  return Object.assign(new PublicNoticeError(message), { status });
}

function matchesRelease(content, source) {
  const releaseId = source.id.slice(4);
  const ids = [...content.matchAll(/\bRelease\s+ID\s*:\s*(\d+)\b/giu)];
  const academicYears = [...content.matchAll(/\bacademic\s+year\s+(\d{4}[-–]\d{2})\b/giu)];
  return ids.length > 0 && ids.every(match => match[1] === releaseId) &&
    academicYears.length > 0 && academicYears.every(match => match[1].replace('–', '-') === '2026-27') &&
    /\bMinistry\s+of\s+Education\b/iu.test(content) && /\bNMMSS\b/u.test(content);
}

function readDeadline(content, stage, publishedOn) {
  const candidates = new Map();
  const monthDays = new Set();
  for (const field of content.matchAll(stagePatterns[stage])) {
    const dateStart = field.index + field[0].length;
    const tail = content.slice(dateStart, dateStart + 100);
    const date = /^([A-Za-z]+)\s+(\d{1,2})(?:,\s+(\d{4}))?\b/u.exec(tail);
    if (!date || field[0].length + date[0].length > 130) return null;
    const afterDate = tail.slice(date[0].length);
    if (/^\s*(?:[-/–—]|or\b|to\b|through\b)/iu.test(afterDate) || joinedDate.test(afterDate)) return null;
    const monthIndex = months.findIndex(month => month.toLowerCase() === date[1].toLowerCase());
    if (monthIndex === -1) return null;
    const monthDay = `${String(monthIndex + 1).padStart(2, '0')}-${date[2].padStart(2, '0')}`;
    const fromTable = field[1].toLowerCase() === 'verification';
    if (!date[3]) {
      // An L1 recap may share the year printed after L2. It can corroborate the table date.
      if (stage !== 'institute' || fromTable || !/^\s*(?:and\b|[.;]|$)/iu.test(afterDate)) return null;
      monthDays.add(monthDay);
      continue;
    }
    const iso = `${date[3]}-${monthDay}`;
    const timestamp = new Date(`${iso}T00:00:00Z`);
    if (iso < publishedOn || !Number.isFinite(+timestamp) || timestamp.toISOString().slice(0, 10) !== iso) return null;
    if (!candidates.get(iso)) candidates.set(iso, fromTable || stage === 'district' ? field[0] + date[0] : null);
  }
  if (candidates.size !== 1) return null;
  const [[deadline, quote]] = candidates;
  return quote && [...monthDays].every(monthDay => deadline.slice(5) === monthDay) ? { deadline, quote } : null;
}

const stageEvidence = result => ({
  status: result ? 'found' : 'needs-review', deadline: result?.deadline ?? null, quote: result?.quote ?? null
});

async function readScrape(response) {
  if (response.status !== 200 || !response.body ||
      !/^application\/json\b/iu.test(response.headers.get('content-type') ?? '')) {
    await response.body?.cancel();
    if (response.status === 504) throw noticeError(504, 'Olostep timed out while checking this notice.');
    throw noticeError(502, 'Olostep could not retrieve this notice. Check the connection and API key.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maximumBytes) throw noticeError(502, 'The notice response exceeded the size limit.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function fetchNotice(source, apiKey, fetchImpl) {
  const signal = AbortSignal.timeout(20_000);
  try {
    const response = await fetchImpl('https://api.olostep.com/v1/scrapes', {
      method: 'POST', redirect: 'error', signal,
      headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ url_to_scrape: source.url, formats: ['text'] })
    });
    const page = await readScrape(response);
    // The live API returns "url"; its published OpenAPI schema uses "url_to_scrape".
    const returnedUrls = [page?.url, page?.url_to_scrape].filter(value => value !== undefined);
    if (page?.object !== 'scrape' || !returnedUrls.length || returnedUrls.some(value => value !== source.url) ||
        (page.result?.page_metadata?.status_code !== undefined && page.result.page_metadata.status_code !== 200) ||
        typeof page.result?.text_content !== 'string' || !page.result.text_content.trim()) {
      throw noticeError(502, 'Olostep did not return the selected public notice.');
    }
    return page.result.text_content;
  } catch (error) {
    if (signal.aborted) throw noticeError(504, 'Olostep timed out while checking this notice.');
    if (error instanceof PublicNoticeError) throw error;
    throw noticeError(502, 'Olostep could not retrieve this notice. Check the connection and API key.');
  }
}

export function createPublicNoticeReader({ apiKey = process.env.OLOSTEP_API_KEY, clock = () => new Date(), fetchImpl = fetch } = {}) {
  const mode = apiKey ? 'olostep' : 'replay';
  return {
    mode, sources,
    async check(sourceId) {
      const source = sources.find(notice => notice.id === sourceId);
      if (!source) throw noticeError(400, 'Choose one of the registered Ministry notices.');
      if (kolkataDay(clock()) < source.publishedOn) throw noticeError(409, 'This edition was published after the desk date.');
      const content = mode === 'olostep' ? await fetchNotice(source, apiKey, fetchImpl) :
        [issuer, 'NMMSS · academic year 2026-27', ...archivedRows[source.id], `Release ID: ${source.id.slice(4)}`].join('\n');
      const identified = matchesRelease(content, source);
      const { id, ...metadata } = source;
      return {
        sourceId: id, ...metadata, mode, checkedAt: clock().toISOString(), stage: 'district',
        ...stageEvidence(identified && readDeadline(content, 'district', source.publishedOn)),
        institute: stageEvidence(identified && readDeadline(content, 'institute', source.publishedOn))
      };
    }
  };
}

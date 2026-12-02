const companies = [
  {
    id: 'airtel',
    label: 'Airtel Business',
    domain: 'airtel.in',
    website: 'https://www.airtel.in/business/',
    replayNames: ['Airtel Business']
  },
  {
    id: 'tata-play',
    label: 'Tata Play / Tata Sky',
    domain: 'tataplay.com',
    website: 'https://www.tataplay.com/',
    replayNames: ['Tata Play Ltd', 'Tata Sky Ltd']
  }
];
const options = Object.freeze(companies.map(({ id, label }) => Object.freeze({ id, label })));
const endpoint = 'https://api.crustdata.com/company/identify';
const maximumBytes = 64 * 1024;
const maximumCandidates = 5;
const legalName = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &.'’(),+\/-]{0,99}$/u;

const normalized = value => typeof value === 'string' ? value.trim().toLowerCase() : '';

function candidate(company, name) {
  // Offer the registered public destination. Provider-returned links are untrusted.
  return { name, domain: company.domain, website: company.website };
}

async function identify(company, apiKey, fetchImpl) {
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
      'x-api-version': '2025-11-01'
    },
    redirect: 'error',
    body: JSON.stringify({ domains: [company.domain], exact_match: true }),
    signal: AbortSignal.timeout(8000)
  });
  if (response.status === 404) {
    await response.body?.cancel();
    return [];
  }
  if (response.status !== 200 || !response.body ||
      !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('content-length')) > maximumBytes) {
    await response.body?.cancel();
    throw new Error();
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.byteLength;
    if (length > maximumBytes) throw new Error();
    chunks.push(chunk);
  }
  const rows = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, length)));
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error();
  const [row] = rows;
  if (row?.match_type !== 'domain' || normalized(row.matched_on) !== company.domain ||
      !Array.isArray(row.matches)) throw new Error();

  const candidates = new Map();
  for (const match of row.matches) {
    const info = match?.company_data?.basic_info;
    if (!info || typeof info !== 'object' || Array.isArray(info)) throw new Error();
    if (normalized(info.primary_domain) !== company.domain || typeof info.name !== 'string' ||
        /[\p{Cc}\p{Cf}]/u.test(info.name)) continue;
    const name = info.name.trim().normalize('NFC');
    if (!legalName.test(name)) continue;
    const key = normalized(name.normalize('NFKC'));
    if (!candidates.has(key)) candidates.set(key, candidate(company, name));
    if (candidates.size === maximumCandidates) break;
  }
  return [...candidates.values()];
}

export function createCompanyLookup({ apiKey = process.env.CRUSTDATA_API_KEY, clock = () => new Date(), fetchImpl = fetch } = {}) {
  const mode = apiKey ? 'crustdata' : 'replay';
  return {
    mode, options,
    async check(optionId) {
      const company = companies.find(option => option.id === optionId);
      if (!company) throw new TypeError('Choose a registered practice company.');
      let candidates = [];
      let status;
      try {
        candidates = mode === 'crustdata'
          ? await identify(company, apiKey, fetchImpl)
          : company.replayNames.map(name => candidate(company, name));
        status = candidates.length ? 'matched' : 'no-match';
      } catch {
        status = 'unavailable';
      }
      return { mode, optionId, status, checkedAt: clock().toISOString(), candidates };
    }
  };
}

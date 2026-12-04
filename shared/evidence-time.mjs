const zonedTimestamp = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::([0-5]\d)(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u;

function parseInstant(value, requireSeconds) {
  const match = typeof value === 'string' && zonedTimestamp.exec(value);
  if (!match || (requireSeconds && match[1] === undefined)) return NaN;
  const day = value.slice(0, 10);
  const midnight = new Date(`${day}T00:00:00.000Z`);
  return Number.isFinite(+midnight) && midnight.toISOString().slice(0, 10) === day ? Date.parse(value) : NaN;
}

export const zonedInstant = value => parseInstant(value, false);
export const evidenceInstant = value => parseInstant(value, true);

export const practiceTimeZone = 'Asia/Kolkata';
const dayFormats = new Map();

export function normalizeTimeZone(value) {
  if (typeof value !== 'string' || value.length > 96 || !/^[A-Za-z][\w.\-/+]*$/u.test(value)) return null;
  try {
    const zone = new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
    return zone === 'Asia/Calcutta' ? practiceTimeZone : zone;
  } catch {
    return null;
  }
}

export function dayInZone(date, timeZone = practiceTimeZone) {
  if (!dayFormats.has(timeZone)) dayFormats.set(timeZone, new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }));
  const values = Object.fromEntries(dayFormats.get(timeZone).formatToParts(date).map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export const kolkataDay = date => dayInZone(date);

export function latestEvidence(records, timestampField, previous = null, asOf = Infinity) {
  const previousAt = evidenceInstant(previous?.[timestampField]);
  let latestAt = previousAt <= asOf ? previousAt : -Infinity;
  let latest = latestAt === -Infinity ? null : previous;
  for (const record of records) {
    const at = evidenceInstant(record[timestampField]);
    if (at >= latestAt && at <= asOf) {
      latestAt = at;
      latest = record;
    }
  }
  return latest;
}

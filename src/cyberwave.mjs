import { createHash } from 'node:crypto';
import { evidenceInstant } from '../shared/evidence-time.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const freshnessMs = 15 * 60_000;
const byteLimit = 32 * 1024;
const replayTwin = 'd0ab8117-f694-4924-94d2-acbe291aa095';
const replayTime = '2026-11-23T03:30:00.000Z';
const replayHistory = [{
  uuid: 'cefa8ec1-1da4-44ae-b6d9-6d5c2e724655',
  twin_uuid: replayTwin,
  timestamp: '2026-11-23T03:28:00.000Z',
  event_type: 'disconnected'
}];

const details = {
  connected: 'The equipment twin reported a connection. Ask the technician to confirm the visit separately.',
  disconnected: 'The equipment twin reported a disconnect. Check the equipment connection before the visit.',
  unknown: 'There is no recent connection event that confirms the equipment can report.',
  stale: 'The last connection event is over 15 minutes old. Check again before the visit.',
  unconfigured: 'Finish configuring the Cyberwave practice equipment twin to check its connection.',
  unavailable: 'Cyberwave could not provide a connection check. Try again later.'
};

function observation(mode, status, checkedAt, detail, observedAt = null) {
  return { source: 'Cyberwave', mode, status, checkedAt, observedAt, detail };
}

function assess(history, twin, mode, checkedAt) {
  const noEvidence = observation(mode, 'unknown', checkedAt, details.unknown);
  if (!Array.isArray(history) || history.length !== 1) return noEvidence;
  const [event] = history;
  if (typeof event?.twin_uuid !== 'string' || event.twin_uuid.toLowerCase() !== twin || !uuid.test(event.uuid)) {
    return noEvidence;
  }
  const instant = evidenceInstant(event.timestamp);
  const age = Date.parse(checkedAt) - instant;
  if (!Number.isFinite(age) || age < 0) return noEvidence;
  const observedAt = new Date(instant).toISOString();
  if (age > freshnessMs) return observation(mode, 'unknown', checkedAt, details.stale, observedAt);
  if (event.event_type === 'disconnected') {
    return observation(mode, 'needs-attention', checkedAt, details.disconnected, observedAt);
  }
  if (event.event_type === 'connected') {
    return observation(mode, 'ready', checkedAt, details.connected, observedAt);
  }
  // Telemetry session boundaries can mark a recording without changing the equipment connection.
  return observation(mode, 'unknown', checkedAt, details.unknown, observedAt);
}

async function readHistory(response) {
  if (response.status !== 200 || !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '') ||
      !response.body || Number(response.headers.get('content-length')) > byteLimit) {
    await response.body?.cancel();
    throw new Error();
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.byteLength;
    if (length > byteLimit) throw new Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
}

export function createCyberwaveReaderFromEnv(env = process.env, { fetchImpl = fetch, clock = () => new Date() } = {}) {
  const token = env.CYBERWAVE_API_KEY;
  const twin = env.RELAY_CYBERWAVE_TWIN_UUID?.toLowerCase();
  if (!token && !twin) {
    return {
      mode: 'replay',
      async check() { return assess(replayHistory, replayTwin, 'replay', replayTime); }
    };
  }
  if (!uuid.test(twin) || typeof token !== 'string' || !/^[!-~]{1,4096}$/u.test(token)) {
    return {
      mode: 'unconfigured',
      async check() { return observation('unconfigured', 'unavailable', clock().toISOString(), details.unconfigured); }
    };
  }
  const url = new URL(`https://api.cyberwave.com/api/v1/twins/${twin}/connection-history?limit=1`);
  return {
    mode: 'live',
    cacheScope: createHash('sha256').update(twin).digest('hex'),
    async check() {
      const checkedAt = clock().toISOString();
      try {
        const response = await fetchImpl(url, {
          method: 'GET',
          headers: { accept: 'application/json', authorization: `Bearer ${token}` },
          redirect: 'error',
          signal: AbortSignal.timeout(6_000)
        });
        return assess(await readHistory(response), twin, 'live', checkedAt);
      } catch {
        return observation('live', 'unavailable', checkedAt, details.unavailable);
      }
    }
  };
}

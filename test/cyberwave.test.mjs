import assert from 'node:assert/strict';
import test from 'node:test';
import { createCyberwaveReaderFromEnv } from '../src/cyberwave.mjs';

const twin = '9c0d6d3a-4f34-450f-a972-436522e6e8ea';
const now = '2026-11-23T03:30:00.000Z';
const clock = () => new Date(now);
const env = { CYBERWAVE_API_KEY: 'synthetic-test-token', RELAY_CYBERWAVE_TWIN_UUID: twin };
const connected = {
  uuid: '010972fe-3edd-48b5-8c02-b5aa222ad8c9', twin_uuid: twin, event_type: 'connected',
  timestamp: '2026-11-23T08:58:00+05:30', metadata: { equipment_name: 'unrelated-fixture-secret' }
};

test('the local replay and incomplete configurations never contact the provider', async () => {
  const options = { clock, fetchImpl: assert.fail };
  const replay = createCyberwaveReaderFromEnv({}, options);
  assert.equal(replay.mode, 'replay');
  const result = await replay.check();
  assert.equal(result.mode, 'replay');
  assert.equal(result.status, 'needs-attention');
  assert.deepEqual(await replay.check(), result);
  for (const invalid of [
    { CYBERWAVE_API_KEY: env.CYBERWAVE_API_KEY }, { RELAY_CYBERWAVE_TWIN_UUID: twin },
    { ...env, RELAY_CYBERWAVE_TWIN_UUID: '../another-twin' }, { ...env, CYBERWAVE_API_KEY: 'two\nlines' }
  ]) {
    const reader = createCyberwaveReaderFromEnv(invalid, options);
    assert.equal(reader.mode, 'unconfigured');
    assert.equal((await reader.check()).status, 'unavailable');
  }
});

test('one authorized check reads one scoped native event and returns only the connection evidence', async () => {
  const calls = [];
  const reader = createCyberwaveReaderFromEnv(env, { clock, fetchImpl: async (url, options) => {
    calls.push([url.toString(), options]);
    return Response.json([connected]);
  } });
  assert.equal(reader.mode, 'live');
  assert.equal(calls.length, 0);
  const result = await reader.check();
  assert.equal(calls.length, 1);
  const [[url, options]] = calls;
  assert.equal(url, `https://api.cyberwave.com/api/v1/twins/${twin}/connection-history?limit=1`);
  assert.equal(options.method, 'GET');
  assert.equal(options.body, undefined);
  assert.equal(options.headers.authorization, `Bearer ${env.CYBERWAVE_API_KEY}`);
  assert.equal(options.redirect, 'error');
  assert.deepEqual(Object.keys(result).sort(), ['checkedAt', 'detail', 'mode', 'observedAt', 'source', 'status']);
  assert.equal(result.status, 'ready');
  assert.equal(result.observedAt, '2026-11-23T03:28:00.000Z');
  assert.equal(result.checkedAt, now);
  assert.doesNotMatch(JSON.stringify(result), /synthetic-test-token|unrelated-fixture-secret|9c0d6d3a/);
});

test('only a recent correlated event can support the equipment check', async () => {
  for (const [overrides, status, observedAt] of [
    [{ event_type: 'disconnected' }, 'needs-attention', '2026-11-23T03:28:00.000Z'],
    [{ event_type: 'telemetry_start' }, 'unknown', '2026-11-23T03:28:00.000Z'],
    [{ event_type: 'telemetry_end' }, 'unknown', '2026-11-23T03:28:00.000Z'],
    [{ event_type: 'unidentified' }, 'unknown', '2026-11-23T03:28:00.000Z'],
    [{ timestamp: '2026-11-23T03:14:59Z' }, 'unknown', '2026-11-23T03:14:59.000Z'],
    [{ timestamp: '2026-11-23T03:30:01Z' }, 'unknown', null],
    [{ timestamp: '2026-11-23T03:25:00' }, 'unknown', null],
    [{ twin_uuid: connected.uuid }, 'unknown', null],
    [{ twin_uuid: null }, 'unknown', null],
    [{ uuid: 'missing-event-id' }, 'unknown', null]
  ]) {
    const reader = createCyberwaveReaderFromEnv(env, {
      clock, fetchImpl: async () => Response.json([{ ...connected, ...overrides }])
    });
    const result = await reader.check();
    assert.equal(result.status, status);
    assert.equal(result.observedAt, observedAt);
  }
  for (const records of [[], {}, [null], [connected, connected]]) {
    const reader = createCyberwaveReaderFromEnv(env, { clock, fetchImpl: async () => Response.json(records) });
    assert.equal((await reader.check()).status, 'unknown');
  }
});

test('provider faults and oversized replies return a redacted unavailable result', async () => {
  for (const fetchImpl of [
    async () => { throw new Error(env.CYBERWAVE_API_KEY); },
    async () => new Response(env.CYBERWAVE_API_KEY, { status: 403 }),
    async () => new Response('<html>login</html>'),
    async () => new Response('{bad JSON', { headers: { 'content-type': 'application/json' } }),
    async () => Response.json(['x'.repeat(33_000)])
  ]) {
    const result = await createCyberwaveReaderFromEnv(env, { clock, fetchImpl }).check();
    assert.equal(result.status, 'unavailable');
    assert.equal(result.mode, 'live');
    assert.equal(result.observedAt, null);
    assert.doesNotMatch(JSON.stringify(result), /synthetic-test-token|login|33_000|9c0d6d3a/);
  }
});

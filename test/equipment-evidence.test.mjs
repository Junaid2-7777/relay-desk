import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createCyberwaveReaderFromEnv } from '../src/cyberwave.mjs';
import { createDeskServer } from '../src/server.mjs';

const sitePath = '/api/errands/demo-visit/equipment-connection';
const visitPath = '/api/fixture/visit';
const sourcePath = '/api/practice/sources';
const twin = '9c0d6d3a-4f34-450f-a972-436522e6e8ea';
const otherTwin = 'a1c6d0cc-59fd-45d2-98ed-24d1cf2218b3';
const eventId = '010972fe-3edd-48b5-8c02-b5aa222ad8c9';
const eventTime = '2026-11-23T03:28:00.000Z';
const firstTime = '2026-11-23T03:30:00.000Z';
const token = 'test-reader-private';
const disconnected = {
  uuid: eventId, twin_uuid: twin, event_type: 'disconnected', timestamp: eventTime,
  metadata: { private_note: 'metadata-private' }
};

async function sandbox(t) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-equipment-'));
  let close;
  t.after(async () => {
    await close?.();
    await rm(dataDir, { recursive: true, force: true });
  });
  return async function start(options) {
    await close?.();
    const server = createDeskServer({ dataDir, householdMode: true, warm: false, ...options });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    close = async () => {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    };
    const root = `http://127.0.0.1:${server.address().port}`;
    const brief = await (await fetch(root + '/api/desk')).json();
    return async function call(path, { body, status = 200, context = brief.deskContext } = {}) {
      const response = await fetch(root + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'X-Relay-Desk': context, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body)
      });
      assert.equal(response.status, status);
      return response.json();
    };
  };
}

const liveReader = (clock, fetchImpl, uuid = twin) => createCyberwaveReaderFromEnv({
  CYBERWAVE_API_KEY: token, RELAY_CYBERWAVE_TWIN_UUID: uuid
}, { clock, fetchImpl });

test('equipment history separates the latest attempt, successful read and dated transition across restart', async t => {
  const start = await sandbox(t);
  let now = firstTime;
  const clock = () => new Date(now);
  let read = Response.json([disconnected]);
  let reads = 0;
  const siteReadiness = liveReader(clock, async () => {
    reads++;
    return read;
  });
  let desk = await start({ reset: true, siteReadiness, clock });
  const before = await desk('/api/inspect');
  const native = await desk(visitPath);
  assert.deepEqual((await desk(sourcePath)).siteReadiness, {
    mode: 'live', latest: null, lastSuccessfulAt: null, lastConnectionEvent: null
  });
  assert.equal(reads, 0);

  const first = await desk(sitePath, { body: {} });
  assert.equal(first.status, 'needs-attention');
  assert.equal(first.lastSuccessfulAt, firstTime);
  assert.deepEqual(first.lastConnectionEvent, { status: 'needs-attention', observedAt: eventTime });
  assert.doesNotMatch(JSON.stringify(first), /test-reader-private|metadata-private|9c0d6d3a|010972fe/);

  now = '2026-11-23T03:33:00.000Z';
  read = new Response('unavailable', { status: 503 });
  const outage = await desk(sitePath, { body: {} });
  assert.equal(outage.status, 'unavailable');
  assert.equal(outage.checkedAt, now);
  assert.equal(outage.lastSuccessfulAt, firstTime);
  assert.deepEqual(outage.lastConnectionEvent, first.lastConnectionEvent);

  desk = await start({ siteReadiness, clock });
  const history = (await desk(sourcePath)).siteReadiness;
  assert.equal(history.latest.status, 'unavailable');
  assert.equal(history.latest.checkedAt, now);
  assert.equal(history.lastSuccessfulAt, firstTime);
  assert.deepEqual(history.lastConnectionEvent, first.lastConnectionEvent);
  assert.equal(reads, 2);

  now = '2026-11-23T03:36:00.000Z';
  read = Response.json([]);
  const empty = await desk(sitePath, { body: {} });
  assert.equal(empty.status, 'unknown');
  assert.equal(empty.lastSuccessfulAt, now);
  assert.deepEqual(empty.lastConnectionEvent, first.lastConnectionEvent);
  assert.deepEqual(await desk('/api/inspect'), before);
  assert.deepEqual(await desk(visitPath), native);
});

test('equipment readbacks remain scoped to the configured twin, live or replay mode and practice reset', async t => {
  const start = await sandbox(t);
  const clock = () => new Date(firstTime);
  const original = liveReader(clock, async () => Response.json([disconnected]));
  let desk = await start({ reset: true, siteReadiness: original, clock });
  await desk(sitePath, { body: {} });

  desk = await start({ siteReadiness: liveReader(clock, assert.fail, otherTwin), clock });
  assert.equal((await desk(sourcePath)).siteReadiness.latest, null);
  desk = await start({ clock });
  assert.equal((await desk(sourcePath)).siteReadiness.latest, null);
  const replay = await desk(sitePath, { body: {} });
  assert.equal(replay.mode, 'replay');

  desk = await start({ siteReadiness: original, clock });
  const live = (await desk(sourcePath)).siteReadiness;
  assert.equal(live.latest.mode, 'live');
  assert.equal(live.lastConnectionEvent?.observedAt, eventTime);
  desk = await start({ reset: true, siteReadiness: original, clock });
  assert.equal((await desk(sourcePath)).siteReadiness.latest, null);
});

test('stopping the visit during an equipment read leaves no saved observation', async t => {
  const start = await sandbox(t);
  const clock = () => new Date(firstTime);
  const started = Promise.withResolvers();
  const pending = Promise.withResolvers();
  const siteReadiness = liveReader(clock, () => {
    started.resolve();
    return pending.promise;
  });
  const desk = await start({ reset: true, siteReadiness, clock });
  const visit = (await desk('/api/desk')).errands.find(row => row.id === 'demo-visit');
  const checking = desk(sitePath, { body: {}, status: 409 });
  await started.promise;
  try {
    const stopped = await desk('/api/errands/demo-visit/tracking', { body: { choice: 'stop', revision: visit.revision } });
    assert.equal(stopped.status, 'stopped');
  } finally {
    pending.resolve(Response.json([disconnected]));
  }
  await checking;
  assert.equal((await desk(sourcePath)).siteReadiness.latest, null);
});

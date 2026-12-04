import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { bindPrivateClock } from '../public/private-clock.mjs';
import { openDesk } from '../src/desk.mjs';
import { validatePrivateSnapshot } from '../src/private-restore-format.mjs';
import { createDeskServer } from '../src/server.mjs';

async function serve(t, config) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-clock-'));
  const server = createDeskServer({ dataDir, ...config });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    await closed;
    await rm(dataDir, { recursive: true, force: true });
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('the private clock crosses midnight in India and requires the current desk', async t => {
  let instant = '2026-12-01T18:29:59.000Z';
  const root = await serve(t, { clock: () => new Date(instant) });
  const { deskContext } = await (await fetch(root + '/api/desk')).json();
  const read = context => fetch(root + '/api/private/clock', { headers: context ? { 'X-Relay-Desk': context } : {} });
  assert.equal((await read()).status, 409);
  assert.equal((await read('other desk')).status, 409);
  assert.deepEqual(await (await read(deskContext)).json(), { today: '2026-12-01', now: instant, timeZone: 'Asia/Kolkata', timeZoneRevision: 0 });
  instant = '2026-12-01T18:30:00.000Z';
  assert.deepEqual(await (await read(deskContext)).json(), { today: '2026-12-02', now: instant, timeZone: 'Asia/Kolkata', timeZoneRevision: 0 });

  const practice = await serve(t, { householdMode: true });
  const { deskContext: practiceContext } = await (await fetch(practice + '/api/desk')).json();
  assert.equal((await fetch(practice + '/api/private/clock', { headers: { 'X-Relay-Desk': practiceContext } })).status, 404);
});

test('a private zone persists, follows its own midnight and preserves report dates across backup and restore', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-zone-preference-'));
  const destination = await mkdtemp(join(tmpdir(), 'relay-zone-destination-'));
  t.after(() => Promise.all([dataDir, destination].map(path => rm(path, { recursive: true, force: true }))));
  let instant = '2026-12-05T07:59:59.000Z';
  const clock = () => new Date(instant);
  let desk = openDesk({ dataDir, clock });
  const other = openDesk({ dataDir: destination, clock });
  try {
    const chosen = desk.setPrivateTimeZone({ timeZone: 'America/Los_Angeles', initialize: true });
    assert.equal(chosen.today, '2026-12-04');
    assert.equal(desk.setPrivateTimeZone({ timeZone: 'Asia/Kolkata', initialize: true }).timeZone, chosen.timeZone);
    assert.throws(() => desk.setPrivateTimeZone({ timeZone: 'Fake/Zone', previousRevision: chosen.timeZoneRevision }), /valid desk time zone/);
    assert.throws(() => desk.setPrivateTimeZone({ timeZone: 'UTC', previousRevision: 0 }), /another tab/);
    const record = desk.save({ note: 'Wait for the lamp.', checkDate: '2026-12-04' });
    const resolved = desk.resolution(record.id, { choice: 'resolve', revision: record.revision });
    assert.equal(resolved.resolutionHistory[0].reportedOn, '2026-12-04');
    desk.close();
    desk = openDesk({ dataDir, clock });
    assert.equal(desk.brief().timeZone, chosen.timeZone);
    const reopened = desk.resolution(record.id, { choice: 'reopen', revision: resolved.revision });
    const changed = desk.setPrivateTimeZone({ timeZone: 'Asia/Kolkata', previousRevision: chosen.timeZoneRevision });
    assert.equal(changed.today, '2026-12-05');
    assert.deepEqual(desk.resolution(record.id, { choice: 'reopen', revision: resolved.revision }), reopened);
    const snapshot = desk.privateExport();
    assert.equal(snapshot.version, 3);
    assert.deepEqual(snapshot.errands[0].resolutionHistory.map(event => [event.timeZone, event.reportedOn]),
      Array(2).fill(['America/Los_Angeles', '2026-12-04']));
    const file = validatePrivateSnapshot(snapshot);
    other.applyPrivateRestore(file, other.previewPrivateRestore(file).previewToken);
    assert.deepEqual(other.privateExport().errands, snapshot.errands);
    assert.equal(other.brief().errands[0].checkDate, '2026-12-04');
    const legacy = structuredClone(snapshot);
    legacy.version = 2;
    assert.throws(() => validatePrivateSnapshot(legacy), /outside this export format/);
    const invalid = structuredClone(snapshot);
    invalid.errands[0].resolutionHistory[0].timeZone = 'Fake/Zone';
    assert.throws(() => validatePrivateSnapshot(invalid), /valid time zone/);
    desk.setPrivateTimeZone({ timeZone: 'America/Los_Angeles', previousRevision: changed.timeZoneRevision });
    instant = '2026-12-05T08:00:00.000Z';
    assert.equal(desk.clockReading().today, '2026-12-05');
  } finally {
    desk.close();
    other.close();
  }
});

test('an existing private note keeps the original Kolkata calendar when a browser first supplies a zone', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-legacy-zone-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const clock = () => new Date('2026-12-04T19:00:00Z');
  let desk = openDesk({ dataDir, clock });
  try {
    desk.save({ note: 'Keep my check.', checkDate: '2026-12-05' });
    desk.close();
    desk = openDesk({ dataDir, clock });
    const reading = desk.setPrivateTimeZone({ timeZone: 'America/Los_Angeles', initialize: true });
    assert.equal(reading.timeZone, 'Asia/Kolkata');
    assert.equal(reading.today, '2026-12-05');
  } finally {
    desk.close();
  }
});

test('visible resume and timer checks coalesce, retry offline and notify once when the desk day changes', async t => {
  const page = new EventTarget();
  const tab = new EventTarget();
  globalThis.window = page;
  globalThis.document = tab;
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const intervals = [];
  page.setInterval = (callback, delay) => intervals.push({ callback, delay });
  const calls = [];
  let respond;
  const changes = [];
  const start = bindPrivateClock(path => {
    calls.push(path);
    return new Promise((resolve, reject) => { respond = { resolve, reject }; });
  }, reading => changes.push(reading));

  const firstDay = { today: '2026-12-01', now: '2026-12-01T18:29:59.000Z' };
  const nextDay = { today: '2026-12-02', now: '2026-12-01T18:30:00.000Z' };
  start(firstDay);
  start(firstDay);
  assert.equal(intervals.length, 1);
  assert.equal(intervals[0].delay, 60_000);
  tab.hidden = true;
  tab.dispatchEvent(new Event('visibilitychange'));
  intervals[0].callback();
  assert.equal(calls.length, 0);
  tab.hidden = false;
  tab.dispatchEvent(new Event('visibilitychange'));
  page.dispatchEvent(new Event('focus'));
  intervals[0].callback();
  assert.deepEqual(calls, ['/api/private/clock']);
  respond.reject(new Error('Offline'));
  await nextTurn();
  assert.deepEqual(changes, []);
  page.dispatchEvent(new Event('pageshow'));
  respond.resolve(firstDay);
  await nextTurn();
  assert.deepEqual(changes, []);
  intervals[0].callback();
  respond.resolve(nextDay);
  await nextTurn();
  page.dispatchEvent(new Event('focus'));
  respond.resolve(nextDay);
  await nextTurn();
  assert.deepEqual(changes, [nextDay]);
  assert.equal(calls.length, 4);
});

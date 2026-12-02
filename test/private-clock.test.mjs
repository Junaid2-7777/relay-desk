import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { bindPrivateClock } from '../public/private-clock.mjs';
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

test('the private clock crosses midnight in India and returns only the date and time for the current desk', async t => {
  let instant = '2026-12-01T18:29:59.000Z';
  const root = await serve(t, { clock: () => new Date(instant) });
  const { deskContext } = await (await fetch(root + '/api/desk')).json();
  const read = context => fetch(root + '/api/private/clock', { headers: context ? { 'X-Relay-Desk': context } : {} });
  assert.equal((await read()).status, 409);
  assert.equal((await read('other desk')).status, 409);
  assert.deepEqual(await (await read(deskContext)).json(), { today: '2026-12-01', now: instant });
  instant = '2026-12-01T18:30:00.000Z';
  assert.deepEqual(await (await read(deskContext)).json(), { today: '2026-12-02', now: instant });

  const practice = await serve(t, { householdMode: true });
  const { deskContext: practiceContext } = await (await fetch(practice + '/api/desk')).json();
  assert.equal((await fetch(practice + '/api/private/clock', { headers: { 'X-Relay-Desk': practiceContext } })).status, 404);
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

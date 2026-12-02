import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createDeskServer } from '../src/server.mjs';

const clock = () => new Date('2026-11-23T03:30:00Z');

async function open(t, settings) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-source-checks-'));
  const server = createDeskServer({ dataDir, clock, ...settings });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    await closed;
    await rm(dataDir, { recursive: true, force: true });
  });
  const root = `http://127.0.0.1:${server.address().port}`;
  const { deskContext } = await (await fetch(root + '/api/desk')).json();
  return async (path, { body, context = deskContext } = {}) => {
    const response = await fetch(root + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(context && { 'X-Relay-Desk': context })
      },
      body: body && JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
  };
}

test('source checks are practice-only and do not change errands, grants or provider records', async t => {
  const practice = await open(t, { householdMode: true, reset: true, warm: false });
  const privateDesk = await open(t, {});
  const path = '/api/practice/sources';
  const noticePath = '/api/practice/public-notice';
  const sitePath = '/api/errands/demo-visit/equipment-connection';
  assert.equal((await privateDesk(path)).status, 404);
  assert.equal((await privateDesk(noticePath, { body: { sourceId: 'pib-2317657' } })).status, 404);
  assert.equal((await privateDesk(sitePath, { body: {} })).status, 404);
  assert.equal((await practice(path, { context: '' })).status, 409);
  assert.equal((await practice(sitePath, { context: 'different-desk', body: {} })).status, 409);

  const before = await practice('/api/inspect');
  const nativeVisit = await practice('/api/fixture/visit');
  const { data: config } = await practice(path);
  assert.equal(config.notices.mode, 'replay');
  assert.equal(config.siteReadiness.mode, 'replay');
  assert.deepEqual(config.notices.sources.map(source => source.id), ['pib-2317657', 'pib-2330936']);
  assert.equal((await practice(noticePath, { body: { sourceId: 'https://example.net/' } })).status, 400);
  assert.equal((await practice(noticePath, { body: { sourceId: 'pib-2317657', note: 'Keep local' } })).status, 400);
  assert.equal((await practice(sitePath, { body: { twin: 'different-twin' } })).status, 400);
  const checks = await Promise.all(config.notices.sources.map(({ id: sourceId }) => practice(noticePath, { body: { sourceId } })));
  assert.deepEqual(checks.map(({ status, data }) => [status, data.mode, data.deadline]), [
    [200, 'replay', '2026-11-30'],
    [200, 'replay', '2026-12-15']
  ]);
  const site = await practice(sitePath, { body: {} });
  assert.equal(site.status, 200);
  assert.equal(site.data.mode, 'replay');
  assert.equal((await practice('/api/errands/unrelated-visit/equipment-connection', { body: {} })).status, 404);
  assert.deepEqual(await practice('/api/inspect'), before);
  assert.deepEqual(await practice('/api/fixture/visit'), nativeVisit);
});

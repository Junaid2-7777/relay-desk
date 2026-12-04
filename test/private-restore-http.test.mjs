import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { maximumPrivateBackupBytes } from '../shared/private-backup.mjs';
import { createDeskServer } from '../src/server.mjs';

const applyPath = '/api/private/restore';
const previewPath = `${applyPath}/preview`;
const exportedAt = '2026-11-27T05:00:00.000Z';
const emptyFile = { format: 'relay-desk-private', version: 1, exportedAt, errands: [] };

async function serve(t, options) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-restore-http-'));
  const server = createDeskServer({ dataDir, clock: () => new Date(exportedAt), ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
    await rm(dataDir, { recursive: true, force: true });
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const { deskContext } = await (await fetch(origin + '/api/desk')).json();
  const post = (path, body, headers) => fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Relay-Desk': deskContext, ...headers },
    body: JSON.stringify(body)
  });
  return { origin, deskContext, post };
}

test('restore requires the current private context, a valid export and the matching preview', async t => {
  const { origin, deskContext, post } = await serve(t);
  const unscoped = await fetch(origin + previewPath, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(emptyFile)
  });
  assert.equal(unscoped.status, 409);
  assert.equal((await post(previewPath, emptyFile, { 'X-Relay-Desk': 'another desk' })).status, 409);
  assert.equal((await post(previewPath, emptyFile, { Origin: 'https://example.test' })).status, 403);
  assert.equal((await post(previewPath, emptyFile, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post(applyPath, emptyFile)).status, 409);
  const malformed = await post(previewPath, { ...emptyFile, version: 5 });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).code, 'private-restore-invalid');
  const invalidUtf8 = await fetch(origin + previewPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Relay-Desk': deskContext },
    body: Uint8Array.of(0x7b, 0x22, 0xff, 0x22, 0x3a, 0x30, 0x7d)
  });
  assert.equal(invalidUtf8.status, 400);

  const checked = await post(previewPath, emptyFile);
  assert.equal(checked.status, 200);
  assert.equal(checked.headers.get('cache-control'), 'no-store');
  const { previewToken, ...counts } = await checked.json();
  assert.match(previewToken, /^[a-f0-9]{64}$/u);
  assert.deepEqual(counts, { add: 0, alreadySaved: 0, keepLocal: 0 });
  const altered = await post(applyPath, { ...emptyFile, exportedAt: '2026-11-28T05:00:00.000Z' }, {
    'X-Relay-Restore': previewToken
  });
  assert.equal(altered.status, 409);
  assert.equal((await altered.json()).code, 'private-restore-conflict');
  const applied = await post(applyPath, emptyFile, { 'X-Relay-Restore': previewToken });
  assert.equal(applied.status, 200);
  assert.deepEqual(await applied.json(), { added: 0, alreadySaved: 0, keepLocal: 0 });
});

test('both practice servers reject preview and restore', async t => {
  for (const options of [{ fixtureMode: true }, { householdMode: true, reset: true }]) {
    const { post } = await serve(t, options);
    assert.equal((await post('/api/errands/demo-refund/reported-credit', {})).status, 404);
    assert.equal((await post(previewPath, emptyFile)).status, 404);
    assert.equal((await post(applyPath, emptyFile, { 'X-Relay-Restore': 'a'.repeat(64) })).status, 404);
  }
});

function sendBytes(origin, path, context, contentLength, chunks) {
  return new Promise((resolve, reject) => {
    const request = httpRequest(new URL(path, origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Relay-Desk': context, ...contentLength }
    }, response => {
      response.resume();
      response.on('end', () => resolve({ status: response.statusCode, connection: response.headers.connection }));
    });
    request.on('error', reject);
    for (const chunk of chunks) request.write(chunk);
    request.end();
  });
}

test('the restore body limit admits a backup beyond the ordinary JSON request limit', async t => {
  const { origin, deskContext, post } = await serve(t);
  const backup = {
    ...emptyFile,
    errands: Array.from({ length: 18 }, (_, index) => ({
      id: `7c9d24a4-4fb6-4562-8767-${String(index).padStart(12, '0')}`,
      revision: 1, kind: 'errand', note: 'x'.repeat(4000), goal: 'Read the letter',
      checkDate: null, merchantDeadline: null, owner: null, status: 'open',
      updates: [], draft: null, resolutionHistory: []
    }))
  };
  assert.ok(Buffer.byteLength(JSON.stringify(backup)) > 65536);
  const checked = await post(previewPath, backup);
  assert.equal(checked.status, 200);
  assert.equal((await checked.json()).add, 18);

  const oversize = await sendBytes(origin, previewPath, deskContext, { 'Content-Length': maximumPrivateBackupBytes + 1 }, []);
  assert.deepEqual(oversize, { status: 413, connection: 'close' });
  const streamed = await sendBytes(origin, '/api/errands/preview', deskContext, {}, [Buffer.alloc(40_000), Buffer.alloc(40_000)]);
  assert.deepEqual(streamed, { status: 413, connection: 'close' });
  assert.deepEqual((await (await fetch(origin + '/api/desk')).json()).errands, []);
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openDesk } from '../src/desk.mjs';
import { createDeskServer } from '../src/server.mjs';

const instant = '2026-11-23T03:30:00.000Z';
const clock = () => new Date(instant);
const download = '/api/private/export';

async function workspace(t) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-private-export-'));
  const closers = [];
  t.after(async () => {
    for (const close of closers.reverse()) await close();
    await rm(dataDir, { recursive: true, force: true });
  });
  return {
    dataDir,
    desk(options) {
      const desk = openDesk({ dataDir, clock, ...options });
      closers.push(() => desk.close());
      return desk;
    },
    async serve(options) {
      const server = createDeskServer({ dataDir, clock, ...options });
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      closers.push(async () => {
        const closed = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closed;
      });
      const origin = `http://127.0.0.1:${server.address().port}`;
      return (path, options) => fetch(origin + path, options);
    }
  };
}

test('the private download keeps exact drafts, updates and user-reported resolution history', async t => {
  const host = await workspace(t);
  const request = await host.serve();
  const { deskContext } = await (await request('/api/desk')).json();
  const headers = { 'X-Relay-Desk': deskContext, 'Content-Type': 'application/json' };
  const getExport = () => request(download, { headers });
  async function write(path, body, method = 'POST') {
    const response = await request(path, { headers, method, body: JSON.stringify(body) });
    assert.ok(response.ok, `${method} ${path} returned ${response.status}`);
    return response.json();
  }
  assert.equal((await request(download)).status, 409);
  assert.equal((await request(download, { headers: { 'X-Relay-Desk': 'stale' } })).status, 409);
  const first = await getExport();
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(first.headers.get('cache-control'), 'no-store');
  assert.equal(first.headers.get('content-disposition'), 'attachment; filename="relay-desk-private-2026-11-23.json"');
  const envelope = { format: 'relay-desk-private', version: 1, exportedAt: instant };
  assert.deepEqual(await first.json(), { ...envelope, errands: [] });

  const note = 'Check whether the shop returned ₹850.';
  const goal = 'Find my refund';
  const saved = await write('/api/errands', { note, goal, checkDate: '2026-11-27' });
  const item = `/api/errands/${saved.id}`;
  const firstUpdate = await write(item + '/updates', { requestId: randomUUID(), text: '  I checked on Monday.\n' });
  const nextUpdate = await write(item + '/updates', { requestId: randomUUID(), text: 'The shop called again.' });
  const draft = await write(item + '/local-draft', { draftRevision: 0, text: ' Hello,\n\tplease send the reference.\r\n ' }, 'PUT');
  assert.equal(firstUpdate.text, '  I checked on Monday.\n');
  assert.equal(draft.text, ' Hello,\n\tplease send the reference.\r\n ');
  await write(item + '/resolution', { choice: 'resolve', revision: 1, reportedOn: '2026-11-22', text: 'I saw the credit.' });
  await write(item + '/resolution', { choice: 'reopen', revision: 2 });
  const another = await write('/api/errands', { note: 'Pick up my parcel.' });
  await write(`/api/errands/${another.id}/draft`, {});
  await write(`/api/errands/${another.id}/tracking`, { choice: 'stop', revision: 1 });

  const result = await (await getExport()).json();
  assert.deepEqual(result, {
    ...envelope,
    errands: [{
      id: saved.id, revision: 3, kind: 'errand', note, goal, checkDate: '2026-11-27',
      status: 'open', owner: null, merchantDeadline: null, updates: [firstUpdate, nextUpdate], draft,
      resolutionHistory: [
        { choice: 'resolve', source: 'user', recordedAt: instant, reportedOn: '2026-11-22', revision: 2, text: 'I saw the credit.' },
        { choice: 'reopen', source: 'user', recordedAt: instant, reportedOn: '2026-11-23', revision: 3 }
      ]
    }, {
      id: another.id, revision: 2, kind: 'errand', note: another.note, goal: another.goal, checkDate: null,
      status: 'stopped', stoppedStatus: 'open', owner: null, merchantDeadline: null,
      updates: [], draft: null, resolutionHistory: []
    }]
  });
  assert.deepEqual(await (await getExport()).json(), result);
});

test('a mixed directory exports only personal fields and both practice modes reject the download', async t => {
  const host = await workspace(t);
  const privateDesk = host.desk();
  const personal = privateDesk.save({ note: 'Ask about my own parcel.' });
  const database = new DatabaseSync(join(host.dataDir, 'desk.sqlite'));
  try {
    const hidden = 'synthetic-private-export-exclusion';
    const insert = database.prepare('INSERT INTO errands (id, revision, record) VALUES (?, 1, ?)');
    // Legacy seeds may have only their fixed ID; newer practice errands carry a marker.
    for (const [id, flags] of [['demo-refund', {}], [randomUUID(), { practiceCase: true }]]) {
      insert.run(id, JSON.stringify({ ...personal, id, note: hidden, ...flags }));
      database.prepare('INSERT INTO errand_updates (id, errandId, text, recordedAt) VALUES (?, ?, ?, ?)')
        .run(randomUUID(), id, hidden, instant);
      database.prepare('INSERT INTO local_drafts VALUES (?, 1, ?)').run(id, hidden);
    }
    const updated = {
      ...personal, status: 'resolved', revision: 2, grants: { read: hidden }, evidence: [hidden], adapterToken: hidden,
      resolutionHistory: [{ choice: 'resolve', source: 'user', revision: 2, reportedOn: '2026-11-23', recordedAt: instant, internal: hidden }]
    };
    database.prepare('UPDATE errands SET record = ?, revision = ? WHERE id = ?').run(JSON.stringify(updated), updated.revision, personal.id);
    const result = privateDesk.privateExport();
    assert.deepEqual(result.errands.map(row => row.id), [personal.id]);
    assert.ok(!JSON.stringify(result).includes(hidden));
    assert.deepEqual(result.errands[0].updates, []);
    assert.equal(result.errands[0].draft, null);
  } finally {
    database.close();
  }
  for (const options of [{ fixtureMode: true }, { householdMode: true }]) {
    const request = await host.serve(options);
    const { deskContext } = await (await request('/api/desk')).json();
    const response = await request(download, { headers: { 'X-Relay-Desk': deskContext } });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('content-disposition'), null);
  }
});

test('concurrent private edits and updates enter the next export together', async t => {
  const host = await workspace(t);
  const writer = host.desk();
  const original = writer.save({ note: 'Check for a letter.' });
  const nextCheckDate = '2026-11-27';
  let writeDuringExport = true;
  const reader = host.desk({ clock: () => {
    if (writeDuringExport) {
      writeDuringExport = false;
      const edited = writer.edit(original.id, { goal: 'Collect the letter.', revision: original.revision });
      writer.addUpdate(original.id, { requestId: randomUUID(), text: 'The letter is ready.', nextCheckDate, revision: edited.revision });
    }
    return clock();
  } });
  const olderExport = reader.privateExport();
  const [before] = olderExport.errands;
  assert.equal(olderExport.version, 1);
  assert.equal(before.goal, original.goal);
  assert.equal(before.checkDate, original.checkDate);
  assert.deepEqual(before.updates, []);
  const newerExport = reader.privateExport();
  const [after] = newerExport.errands;
  assert.equal(newerExport.version, 2);
  assert.equal(after.goal, 'Collect the letter.');
  assert.equal(after.checkDate, nextCheckDate);
  assert.equal(after.updates[0].text, 'The letter is ready.');
  assert.equal(after.updates[0].nextCheckDate, nextCheckDate);
});

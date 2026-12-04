import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openDesk } from '../src/desk.mjs';
import { validatePrivateSnapshot } from '../src/private-restore-format.mjs';

const instant = '2026-11-23T03:30:00.000Z';
const clock = () => new Date(instant);
const conflict = { status: 409, code: 'private-restore-conflict' };
const exportSnapshot = desk => validatePrivateSnapshot(desk.privateExport());

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'relay-private-restore-'));
  const closers = [];
  t.after(async () => {
    for (const close of closers.reverse()) close();
    await rm(root, { recursive: true, force: true });
  });
  return {
    data: name => join(root, name),
    desk(name) {
      const desk = openDesk({ dataDir: join(root, name), clock });
      const close = () => desk.close();
      closers.push(close);
      return { ...desk, close() {
        closers.splice(closers.indexOf(close), 1);
        close();
      } };
    }
  };
}

test('distinct personal INR credits and their corrections survive retry, restart and restore', async t => {
  const host = await workspace(t);
  const desk = host.desk('credits');
  const peer = host.desk('credits');
  const errand = desk.save({ note: 'Wait for this fictional refund.' });
  const scope = { reference: 'CD-18', currency: 'INR' };
  const write = body => desk.recordPrivateCredit(errand.id, { ...scope, ...body });
  write({ choice: 'setup', amountMinor: 85027, revision: 1 });
  const first = { choice: 'record', receipt: 'receipt-a', amountMinor: 35012, revision: 2 };
  write(first);
  assert.equal(write(first).revision, 3);
  assert.equal(write({ ...first, receipt: 'RECEIPT-A', revision: 3 }).revision, 3);
  const second = { choice: 'record', receipt: 'receipt-b', amountMinor: 50015, revision: 3 };
  for (const bad of [{ ...second, currency: 'USD' }, { ...second, reference: 'CD-81' }, { ...second, amountMinor: 1.5 }]) {
    assert.throws(() => write(bad), { status: 400 });
  }
  assert.equal(write(second).status, 'open');
  const original = exportSnapshot(desk);
  assert.equal(original.version, 4);
  assert.deepEqual(original.errands[0].privateRefund.events.map(event => event.amountMinor), [35012, 50015]);
  const correction = { choice: 'correct', receipt: 'receipt-b', amountMinor: 49915, revision: 4 };
  write(correction);
  assert.throws(() => peer.recordPrivateCredit(errand.id, { ...scope, ...correction, amountMinor: 49815 }), { status: 409 });
  assert.equal(write(first).revision, 5);
  assert.equal(write(correction).revision, 5);
  assert.throws(() => write({ ...first, amountMinor: 35000, revision: 5 }), { status: 409 });
  write({ ...correction, amountMinor: 0, revision: 5 });
  const resolved = desk.resolution(errand.id, { revision: 6, choice: 'resolve' });
  assert.equal(write(correction).status, 'resolved');
  assert.throws(() => write({ ...correction, revision: resolved.revision, amountMinor: 17 }), { status: 409 });
  const snapshot = exportSnapshot(desk);
  const target = host.desk('restored');
  target.applyPrivateRestore(snapshot, target.previewPrivateRestore(snapshot).previewToken);
  target.close();
  const reopened = host.desk('restored');
  const row = reopened.privateExport().errands[0];
  assert.deepEqual(row, snapshot.errands[0]);
  assert.deepEqual(row.privateRefund.events.map(e => [e.choice, e.amountMinor, e.source]), [
    ['record', 35012, 'user'], ['record', 50015, 'user'], ['correct', 49915, 'user'], ['correct', 0, 'user']
  ]);
  assert.deepEqual(reopened.inspect().effects, []);
  const plan = reopened.previewDeletion(errand.id);
  assert.equal(plan.creditReports, 4);
  reopened.deleteErrand(errand.id, plan.token);
  assert.deepEqual(reopened.privateExport().errands, []);
  for (const corrupt of [
    scope => { scope.events[0].source = 'bank'; }, scope => { scope.events[1].receipt = 'receipt-a'; },
    scope => { scope.events[1].choice = 'correct'; }, scope => { scope.events[1].revision = 3; },
    scope => { scope.expectedMinor = 0; }, scope => { scope.events[0].amountMinor = -1; }
  ]) {
    const file = structuredClone(snapshot);
    corrupt(file.errands[0].privateRefund);
    assert.throws(() => validatePrivateSnapshot(file), { code: 'private-restore-invalid' });
  }
});

test('restoring a real export keeps IDs, exact drafts, updates and local reports across a restart', async t => {
  const host = await workspace(t);
  const source = host.desk('source');
  const target = host.desk('target');
  const errand = source.save({
    note: 'My shop promised to refund the lamp.',
    goal: 'Check the lamp refund',
    doneWhen: 'The matching lamp credit posts.',
    checkDate: '2026-11-24'
  });
  source.addUpdate(errand.id, { requestId: randomUUID(), text: '  The shop replied.\r\n' });
  const dated = { requestId: randomUUID(), text: 'I checked again.', nextCheckDate: '2026-11-25', revision: errand.revision };
  const { errand: rescheduled, ...entry } = source.addUpdate(errand.id, dated);
  source.saveLocalDraft(errand.id, { text: '  Hello,\r\nwhere is the refund?\n ', draftRevision: 0 });
  const resolved = source.resolution(errand.id, {
    choice: 'resolve', text: 'I saw the credit.', reportedOn: '2026-11-22', revision: rescheduled.revision
  });
  const stopped = source.save({ note: 'Ask the library about the old membership.' });
  source.tracking(stopped.id, { choice: 'stop', revision: 1 });
  const snapshot = exportSnapshot(source);
  assert.equal(snapshot.version, 3);
  assert.equal(snapshot.errands[0].doneWhen, 'The matching lamp credit posts.');
  const preview = target.previewPrivateRestore(snapshot);
  assert.deepEqual(preview, { add: 2, alreadySaved: 0, keepLocal: 0, previewToken: preview.previewToken });
  assert.match(preview.previewToken, /^[a-f0-9]{64}$/u);
  assert.deepEqual(target.privateExport().errands, []);
  const restored = target.applyPrivateRestore(snapshot, preview.previewToken);
  assert.deepEqual(restored, { added: 2, alreadySaved: 0, keepLocal: 0 });
  assert.deepEqual(target.privateExport(), snapshot);
  assert.deepEqual(target.inspect().grants, []);
  assert.deepEqual(target.inspect().effects, []);
  const edited = target.edit(errand.id, { goal: 'Record the lamp credit', checkDate: '2026-11-26', revision: resolved.revision });
  target.close();

  const reopened = host.desk('target');
  assert.deepEqual(reopened.applyPrivateRestore(snapshot, preview.previewToken), restored);
  assert.deepEqual(reopened.addUpdate(errand.id, dated), { ...entry, errand: edited });
  const after = reopened.privateExport();
  assert.equal(after.errands.length, 2);
  assert.equal(after.errands[0].goal, 'Record the lamp credit');
  assert.equal(after.errands[0].doneWhen, errand.doneWhen);
  const replay = reopened.previewPrivateRestore(snapshot);
  assert.deepEqual(replay, { add: 0, alreadySaved: 1, keepLocal: 1, previewToken: replay.previewToken });
  assert.deepEqual(reopened.applyPrivateRestore(snapshot, replay.previewToken), { added: 0, alreadySaved: 1, keepLocal: 1 });
  assert.deepEqual(reopened.privateExport(), after);
});

test('the legacy SQLite schema migrates without changing private text containing NUL', async t => {
  const host = await workspace(t);
  const legacyDesk = host.desk('source');
  const target = host.desk('target');
  const errand = legacyDesk.save({ note: 'Check for a letter.' });
  legacyDesk.close();
  const draftText = '  \u0000Please send the reference for ₹500.\r\n ';
  const updateText = '\u0000The letter arrived today.';
  const updateId = randomUUID();
  // Recreate the old update schema and its existing data before reopening the desk.
  const database = new DatabaseSync(join(host.data('source'), 'desk.sqlite'));
  try {
    database.exec('ALTER TABLE errand_updates DROP COLUMN nextCheckDate');
    database.prepare('INSERT INTO local_drafts VALUES (?, ?, ?)').run(errand.id, 1, draftText);
    database.prepare('INSERT INTO errand_updates VALUES (?, ?, ?, ?)').run(updateId, errand.id, updateText, instant);
  } finally {
    database.close();
  }

  const source = host.desk('source');
  const expectedDraft = { text: draftText, draftRevision: 1 };
  const expectedUpdate = { id: updateId, text: updateText, recordedAt: instant };
  assert.deepEqual(source.draft(errand.id), expectedDraft);
  assert.deepEqual(source.updates(errand.id), { updates: [expectedUpdate] });
  assert.deepEqual(source.saveLocalDraft(errand.id, { text: draftText, draftRevision: 0 }), expectedDraft);
  assert.deepEqual(source.addUpdate(errand.id, { text: updateText, requestId: updateId }), expectedUpdate);

  const snapshot = exportSnapshot(source);
  assert.equal(snapshot.version, 1);
  assert.deepEqual(snapshot.errands[0].draft, expectedDraft);
  assert.deepEqual(snapshot.errands[0].updates, [expectedUpdate]);
  const { previewToken } = target.previewPrivateRestore(snapshot);
  assert.equal(target.applyPrivateRestore(snapshot, previewToken).added, 1);
  assert.deepEqual(target.draft(errand.id), expectedDraft);
  assert.deepEqual(target.updates(errand.id), { updates: [expectedUpdate] });
  assert.equal(target.previewPrivateRestore(snapshot).alreadySaved, 1);
  assert.deepEqual(target.privateExport(), snapshot);
});

test('a removed private draft cannot reappear from an old save or delete a later replacement', async t => {
  const host = await workspace(t);
  const source = host.desk('source');
  const errand = source.save({ note: 'Wait for a repair.' });
  const stale = source.saveLocalDraft(errand.id, { text: 'First draft', draftRevision: 0 });
  const cleared = source.removeLocalDraft(errand.id, stale);
  assert.deepEqual(source.removeLocalDraft(errand.id, stale), cleared);
  assert.equal(cleared.text, '');
  assert.deepEqual(source.draft(errand.id), cleared);
  assert.equal(source.privateExport().errands[0].draft, null);
  assert.throws(() => source.saveLocalDraft(errand.id, stale), { code: 'local-draft-conflict' });
  const replacement = source.saveLocalDraft(errand.id, { text: 'Replacement words', draftRevision: cleared.draftRevision });
  assert.throws(() => source.removeLocalDraft(errand.id, stale), { code: 'local-draft-conflict' });
  assert.deepEqual(source.draft(errand.id), replacement);
});

test('private deletion binds its confirmation to all saved text and permits a deliberate later restore', async t => {
  const host = await workspace(t);
  const desk = host.desk('source');
  const target = host.desk('target');
  const intent = { requestId: randomUUID(), note: 'Synthetic repair note' };
  const record = desk.save(intent);
  const keep = desk.save({ note: 'Synthetic second errand' });
  const draftPlan = desk.previewDeletion(record.id);
  desk.saveLocalDraft(record.id, { draftRevision: 0, text: 'Synthetic saved draft' });
  assert.throws(() => desk.deleteErrand(record.id, draftPlan.token), { code: 'delete-conflict' });
  const updatePlan = desk.previewDeletion(record.id);
  desk.addUpdate(record.id, { requestId: randomUUID(), text: 'Synthetic update' });
  assert.throws(() => desk.deleteErrand(record.id, updatePlan.token), { code: 'delete-conflict' });
  const backup = exportSnapshot(desk);
  const plan = desk.previewDeletion(record.id);
  assert.deepEqual([plan.hasDraft, plan.updates], [true, 1]);
  assert.throws(() => desk.deleteErrand(keep.id, plan.token), { code: 'delete-conflict' });
  assert.deepEqual(desk.deleteErrand(record.id, plan.token), { id: record.id, deleted: true });
  assert.deepEqual(desk.deleteErrand(record.id, plan.token), { id: record.id, deleted: true });
  assert.throws(() => desk.save(intent), { status: 409 });
  assert.deepEqual(desk.privateExport().errands.map(row => row.id), [keep.id]);
  assert.throws(() => desk.draft(record.id), { status: 404 });
  assert.throws(() => desk.updates(record.id), { status: 404 });
  assert.equal(desk.applyPrivateRestore(backup, desk.previewPrivateRestore(backup).previewToken).added, 1);
  assert.throws(() => desk.deleteErrand(record.id, plan.token), { code: 'delete-conflict' });

  const imported = target.previewPrivateRestore(backup).previewToken;
  target.applyPrivateRestore(backup, imported);
  target.deleteErrand(record.id, target.previewDeletion(record.id).token);
  assert.throws(() => target.applyPrivateRestore(backup, imported), conflict);
  assert.equal(target.applyPrivateRestore(backup, target.previewPrivateRestore(backup).previewToken).added, 1);
  assert.equal(target.draft(record.id).text, 'Synthetic saved draft');
});

test('a relevant edit in another connection invalidates the preview and a new preview keeps the local copy', async t => {
  const host = await workspace(t);
  const source = host.desk('source');
  const target = host.desk('target');
  const editor = host.desk('target');
  const shared = source.save({ note: 'Ask for a new key.' });
  const snapshot = exportSnapshot(source);
  target.applyPrivateRestore(snapshot, target.previewPrivateRestore(snapshot).previewToken);
  source.save({ note: 'Check my post.' });
  const expanded = exportSnapshot(source);
  const preview = target.previewPrivateRestore(expanded);
  assert.deepEqual(preview, { add: 1, alreadySaved: 1, keepLocal: 0, previewToken: preview.previewToken });
  editor.saveLocalDraft(shared.id, { text: 'My newer draft.', draftRevision: 0 });
  assert.throws(() => target.applyPrivateRestore(expanded, preview.previewToken), conflict);
  assert.equal(target.privateExport().errands.length, 1);
  assert.equal(target.draft(shared.id).text, 'My newer draft.');

  const reviewed = target.previewPrivateRestore(expanded);
  assert.deepEqual(reviewed, { add: 1, alreadySaved: 0, keepLocal: 1, previewToken: reviewed.previewToken });
  editor.save({ note: 'Keep this unrelated errand as well.' });
  assert.deepEqual(target.applyPrivateRestore(expanded, reviewed.previewToken), { added: 1, alreadySaved: 0, keepLocal: 1 });
  assert.equal(target.privateExport().errands.length, 3);
  assert.equal(target.draft(shared.id).text, 'My newer draft.');
});

test('a late row or update ID collision rolls back the whole file without listing hidden records', async t => {
  const host = await workspace(t);
  const source = host.desk('source');
  const target = host.desk('target');
  const first = source.save({ note: 'Check my library loan.' });
  const second = source.save({ note: 'Check my utility account.' });
  const updateId = randomUUID();
  source.addUpdate(second.id, { requestId: updateId, text: 'I made a call.' });

  const snapshot = exportSnapshot(source);
  const preview = target.previewPrivateRestore(snapshot);
  const database = new DatabaseSync(join(host.data('target'), 'desk.sqlite'));
  try {
    const hidden = { ...second, note: 'Synthetic practice detail', practiceCase: true };
    database.prepare('INSERT INTO errands VALUES (?, ?, ?)').run(hidden.id, hidden.revision, JSON.stringify(hidden));
    assert.deepEqual(target.previewPrivateRestore(snapshot), preview);
    assert.throws(() => target.applyPrivateRestore(snapshot, preview.previewToken), conflict);
    assert.deepEqual(target.privateExport().errands, []);
    const saved = database.prepare('SELECT record FROM errands ORDER BY rowid').all().map(row => JSON.parse(row.record));
    assert.deepEqual(saved, [hidden]);

    database.prepare('DELETE FROM errands WHERE id = ?').run(hidden.id);
    const local = target.save({ note: 'Keep this newer errand.' });
    const update = target.addUpdate(local.id, { requestId: updateId, text: 'This update belongs to my newer errand.' });
    assert.deepEqual(target.previewPrivateRestore(snapshot), preview);
    assert.throws(() => target.applyPrivateRestore(snapshot, preview.previewToken), conflict);
    assert.deepEqual(target.privateExport().errands.map(row => row.id), [local.id]);
    assert.deepEqual(target.privateExport().errands[0].updates, [update]);
    assert.throws(() => target.updates(first.id), { status: 404 });
  } finally {
    database.close();
  }
});

test('a preview token is bound to its desk and complete file before and after successful restore', async t => {
  const host = await workspace(t);
  const source = host.desk('source');
  const target = host.desk('target');
  const other = host.desk('other');
  source.save({ note: 'Ask when the replacement arrives.' });
  const snapshot = exportSnapshot(source);
  const editedFile = structuredClone(snapshot);
  editedFile.errands[0].goal = 'Ask for a new delivery estimate';
  const { previewToken } = target.previewPrivateRestore(snapshot);
  assert.throws(() => target.applyPrivateRestore(editedFile, previewToken), conflict);
  assert.throws(() => other.applyPrivateRestore(snapshot, previewToken), conflict);
  assert.deepEqual(target.applyPrivateRestore(snapshot, previewToken), { added: 1, alreadySaved: 0, keepLocal: 0 });
  assert.throws(() => target.applyPrivateRestore(editedFile, previewToken), conflict);
  assert.deepEqual(other.privateExport().errands, []);
  assert.deepEqual(target.privateExport(), snapshot);
});

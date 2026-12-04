import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { openDesk } from '../src/desk.mjs';
import { PrivateRestoreFormatError, validatePrivateSnapshot } from '../src/private-restore-format.mjs';

const firstInstant = '2026-11-23T18:31:00.000Z';
const errandId = '00000000-0000-0000-0000-000000000001';
const updateId = '00000000-0000-0000-0000-00000000002a';

function snapshot() {
  return {
    format: 'relay-desk-private',
    version: 1,
    exportedAt: firstInstant,
    errands: [{
      id: errandId, revision: 2, kind: 'refund', note: 'The shop promised a refund.', goal: 'Check the refund.',
      checkDate: '2028-02-29', merchantDeadline: null, owner: 'Shop', status: 'resolved',
      updates: [{ id: updateId, text: '  Called today.\r\n ', recordedAt: firstInstant }],
      draft: { text: '\tHi there.\n\nRegards, Jaya', draftRevision: 1 },
      resolutionHistory: [{
        choice: 'resolve', source: 'user', recordedAt: firstInstant, reportedOn: '2026-11-24', revision: 2,
        text: 'I received the credit.'
      }]
    }]
  };
}

test('untouched private exports validate losslessly and canonicalize member order', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-restore-format-'));
  let instant = firstInstant;
  const desk = openDesk({ dataDir, clock: () => new Date(instant) });
  t.after(async () => {
    desk.close();
    await rm(dataDir, { recursive: true, force: true });
  });
  const empty = desk.privateExport();
  assert.deepEqual(validatePrivateSnapshot(empty), empty);
  const legacy = desk.save({ note: 'Ask about the parcel.' });
  desk.tracking(legacy.id, { choice: 'stop', revision: legacy.revision });
  const errand = desk.save({
    requestId: 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', note: 'The shop promised a refund of ₹500.',
    checkDate: '2028-02-29'
  });
  desk.addUpdate(errand.id, { requestId: randomUUID().toUpperCase(), text: '  The merchant called.\r\n ' });
  desk.saveLocalDraft(errand.id, { text: '\tHello,\nplease send the reference.\n ', draftRevision: 0 });
  desk.resolution(errand.id, { choice: 'resolve', revision: 1, reportedOn: '2026-11-24', text: 'I received the credit.' });
  // System clocks can go backwards. Revisions retain action order.
  instant = '2026-11-23T16:00:00.000Z';
  desk.resolution(errand.id, { choice: 'reopen', revision: 2 });
  const exported = desk.privateExport();
  const reordered = JSON.parse(JSON.stringify(exported), (key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse())
      : value);
  const canonical = validatePrivateSnapshot(reordered);
  assert.deepEqual(canonical, exported);
  assert.equal(JSON.stringify(canonical), JSON.stringify(exported));
  assert.equal(canonical.errands[1].id, errand.id);
});

test('malformed data, provider state and unsupported export versions are rejected', () => {
  for (const [change, message] of [
    [file => { file.version = 5; }, /version 1 through 4/],
    [file => { file.exportedAt = '2026-11-23T18:31:00.000+00:00'; }, /UTC timestamp/],
    [file => { delete file.errands[0].merchantDeadline; }, /missing a required field/],
    [file => { file.errands[0].checkDate = '2026-02-29'; }, /calendar date/],
    [file => { file.errands[0].note = 'x'.repeat(4001); }, /4000 characters/],
    [file => { file.errands[0].draft.text = ' '; }, /8000 characters/],
    [file => { file.errands[0].draft.draftRevision = 0; }, /valid saved revision/],
    [file => { file.errands[0].updates[0].recordedAt = '2026-02-30T00:00:00.000Z'; }, /UTC timestamp/],
    [file => { file.errands[0].updates[0].id = updateId.toUpperCase(); }, /original update ID/],
    [file => { file.errands[0].id = 'demo-refund'; }, /saved reference/],
    [file => { file.errands[0].grants = {}; }, /outside this export format/],
    [file => { file.errands[0].status = 'verified'; }, /tracking state/],
    [file => { file.errands[0].kind = 'visit'; }, /tracking state/]
  ]) {
    const file = snapshot();
    change(file);
    assert.throws(() => validatePrivateSnapshot(file), { name: 'PrivateRestoreFormatError', message, status: 400, code: 'private-restore-invalid' });
  }
});

test('version 2 updates can preserve a historical next check date', () => {
  const file = snapshot();
  const update = file.errands[0].updates[0];
  update.nextCheckDate = '2026-11-25';
  assert.throws(() => validatePrivateSnapshot(file), /outside this export format/);
  file.version = 2;
  assert.deepEqual(validatePrivateSnapshot(file), file);
  for (const date of [null, '', '2026-02-29']) {
    update.nextCheckDate = date;
    assert.throws(() => validatePrivateSnapshot(file), /update 1 next check date must be a calendar date/);
  }
  delete update.nextCheckDate;
  assert.deepEqual(validatePrivateSnapshot(file), file);
});

test('only version 3 can restore a private completion condition', () => {
  const file = snapshot();
  const [errand] = file.errands;
  errand.doneWhen = 'I see the posted credit for this return.';
  for (const version of [1, 2]) {
    file.version = version;
    assert.throws(() => validatePrivateSnapshot(file), /outside this export format/);
  }
  file.version = 3;
  assert.deepEqual(validatePrivateSnapshot(file), file);
  for (const invalid of ['', null, 'x'.repeat(501)]) {
    errand.doneWhen = invalid;
    assert.throws(() => validatePrivateSnapshot(file), /completion condition/);
  }
});

test('duplicate references and inconsistent resolution reports cannot enter the desk', () => {
  for (const [change, message] of [
    [file => { file.errands.push(structuredClone(file.errands[0])); }, /duplicate errand/],
    [file => { file.errands.push({ ...file.errands[0], id: randomUUID() }); }, /duplicate update/],
    [file => { file.errands[0].status = 'open'; }, /last resolution report/],
    [file => { file.errands[0].resolutionHistory[0].source = 'provider'; }, /personal resolution reports/],
    [file => { file.errands[0].resolutionHistory[0].choice = 'reopen'; }, /personal resolution reports/],
    [file => { file.errands[0].resolutionHistory[0].revision = 3; }, /revision history/],
    [file => { file.errands[0].resolutionHistory[0].reportedOn = '2026-11-25'; }, /recorded resolution action/],
    [file => { file.errands[0].resolutionHistory[0].text = 'x'.repeat(501); }, /500 characters/]
  ]) {
    const file = snapshot();
    change(file);
    assert.throws(() => validatePrivateSnapshot(file), { name: 'PrivateRestoreFormatError', message });
  }
});

test('an oversized collection is rejected before attempting to read its rows', () => {
  const file = snapshot();
  file.errands[0].updates = Array(25_001);
  assert.throws(() => validatePrivateSnapshot(file), /up to 25,000 history entries/);
  file.errands = Array(10_001);
  assert.throws(() => validatePrivateSnapshot(file), /up to 10,000 errands/);
  file.errands = [undefined];
  assert.throws(() => validatePrivateSnapshot(file), PrivateRestoreFormatError);
});

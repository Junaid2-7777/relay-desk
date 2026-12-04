import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { decodePrivateUpdate, privateSnapshotErrand } from './private-export.mjs';

const fingerprint = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const changed = () => new PrivateRestoreConflict('The desk or file changed. Preview the restore again.');
const blocked = () => new PrivateRestoreConflict('A record from this file could not be added. Open the file in a fresh private desk.');

export class PrivateRestoreConflict extends Error {
  code = 'private-restore-conflict';
}

// Both operations are invoked under the desk's context-checked transaction.
export function openPrivateRestore(database, lastDeletedToken) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS private_restore_receipts (
      token TEXT PRIMARY KEY,
      fileHash TEXT NOT NULL,
      added INTEGER NOT NULL,
      alreadySaved INTEGER NOT NULL,
      keepLocal INTEGER NOT NULL
    ) STRICT
  `);
  const readErrand = database.prepare(`
    SELECT e.record, CAST(d.text AS BLOB) AS text, d.draftRevision
    FROM visible_errands AS e LEFT JOIN local_drafts AS d ON d.errandId = e.id
    WHERE e.id = ?
  `);
  const readUpdates = database.prepare(`
    SELECT id, CAST(text AS BLOB) AS text, recordedAt, nextCheckDate FROM errand_updates WHERE errandId = ? ORDER BY rowid
  `);
  const insertErrand = database.prepare(`
    INSERT INTO errands (id, revision, record) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING
  `);
  const insertDraft = database.prepare('INSERT INTO local_drafts (errandId, text, draftRevision) VALUES (?, ?, ?)');
  const insertUpdate = database.prepare(`
    INSERT INTO errand_updates (id, errandId, text, recordedAt, nextCheckDate)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING
  `);
  const readReceipt = database.prepare(`
    SELECT added, alreadySaved, keepLocal FROM private_restore_receipts WHERE token = ? AND fileHash = ?
  `);
  const insertReceipt = database.prepare('INSERT INTO private_restore_receipts VALUES (?, ?, ?, ?, ?)');

  function classify(snapshot, fileHash) {
    const add = [];
    const saved = [];
    let alreadySaved = 0;
    let keepLocal = 0;
    for (const errand of snapshot.errands) {
      const row = readErrand.get(errand.id);
      if (!row) {
        add.push(errand);
        continue;
      }
      const current = privateSnapshotErrand(row);
      current.updates = readUpdates.all(errand.id).map(decodePrivateUpdate);
      saved.push(current);
      if (isDeepStrictEqual(current, errand)) alreadySaved++;
      else keepLocal++;
    }
    return { add, alreadySaved, keepLocal, previewToken: fingerprint([fileHash, saved]) };
  }

  function restoreErrand(errand) {
    const { id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status, stoppedStatus,
      doneWhen, privateRefund, resolutionHistory, draft, updates } = errand;
    const record = {
      id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status,
      ...(doneWhen !== undefined && { doneWhen }),
      ...(privateRefund && { privateRefund }),
      ...(stoppedStatus !== undefined && { stoppedStatus }),
      evidence: [], resolutionHistory
    };
    if (!insertErrand.run(id, revision, JSON.stringify(record)).changes) throw blocked();
    if (draft) insertDraft.run(id, draft.text, draft.draftRevision);
    for (const update of updates) {
      if (!insertUpdate.run(update.id, id, update.text, update.recordedAt, update.nextCheckDate ?? null).changes) throw blocked();
    }
  }

  function hashFile(context, snapshot) {
    // An intentional restore after deletion needs a fresh confirmation, even for the same file.
    const deleted = snapshot.errands.map(errand => lastDeletedToken(errand.id)).filter(Boolean);
    return fingerprint(deleted.length ? [context, snapshot, deleted] : [context, snapshot]);
  }

  return {
    preview(snapshot, context) {
      const { add, alreadySaved, keepLocal, previewToken } = classify(snapshot, hashFile(context, snapshot));
      return { add: add.length, alreadySaved, keepLocal, previewToken };
    },
    apply(snapshot, previewToken, context) {
      if (typeof previewToken !== 'string' || !/^[a-f0-9]{64}$/u.test(previewToken)) throw changed();
      const fileHash = hashFile(context, snapshot);
      const previous = readReceipt.get(previewToken, fileHash);
      if (previous) return { ...previous };
      const { add, alreadySaved, keepLocal, previewToken: currentToken } = classify(snapshot, fileHash);
      if (previewToken !== currentToken) throw changed();
      for (const errand of add) restoreErrand(errand);
      const added = add.length;
      if (added) insertReceipt.run(previewToken, fileHash, added, alreadySaved, keepLocal);
      return { added, alreadySaved, keepLocal };
    }
  };
}

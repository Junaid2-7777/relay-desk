import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { evidenceInstant } from '../shared/evidence-time.mjs';
import { openDatabase } from './sqlite.mjs';

export const practiceReceiptSource = Object.freeze({ issuer: 'library-practice', label: 'Practice library' });
const libraryProof = { issuer: practiceReceiptSource.issuer, type: 'receipt', status: 'closed' };
export class ReceiptPlanError extends Error {}
export class ReceiptFeedUnavailable extends Error {}

const identifier = /^[a-z0-9][a-z0-9._:-]{0,99}$/iu;

export function isReceiptIdentifier(value) {
  return typeof value === 'string' && identifier.test(value);
}

export function receiptIdentifier(value, label) {
  if (typeof value !== 'string' || !isReceiptIdentifier(value.trim())) {
    throw new ReceiptPlanError(`Enter ${label} with up to 100 letters, digits or reference punctuation.`);
  }
  return value.trim();
}

function receiptRecord(row) {
  const { fields, ...receipt } = row;
  return fields === null ? receipt : { ...receipt, fields: JSON.parse(fields) };
}

export function openReceiptFixture({ dataDir, clock = () => new Date() }) {
  mkdirSync(dataDir, { recursive: true });
  const database = openDatabase(join(dataDir, 'providers.sqlite'));
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS receipt_sources (
      issuer TEXT PRIMARY KEY,
      label TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS receipt_proof_types (
      issuer TEXT NOT NULL REFERENCES receipt_sources(issuer) ON DELETE CASCADE,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (issuer, type, status)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS receipt_records (
      issuer TEXT NOT NULL REFERENCES receipt_sources(issuer),
      id TEXT NOT NULL,
      subject TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      occurredAt TEXT NOT NULL,
      fields TEXT,
      PRIMARY KEY (issuer, id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS receipt_scope ON receipt_records(issuer, subject);
    CREATE TABLE IF NOT EXISTS receipt_reads (
      id INTEGER PRIMARY KEY,
      issuer TEXT NOT NULL,
      subject TEXT NOT NULL,
      checkedAt TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS receipt_offline (
      issuer TEXT PRIMARY KEY REFERENCES receipt_sources(issuer) ON DELETE CASCADE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS receipt_failed_reads (
      readId INTEGER PRIMARY KEY REFERENCES receipt_reads(id) ON DELETE CASCADE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS receipt_checkpoint_reads (
      checkpoint TEXT NOT NULL,
      attempt INTEGER NOT NULL CHECK (attempt IN (1, 2)),
      binding TEXT NOT NULL,
      readId INTEGER NOT NULL UNIQUE REFERENCES receipt_reads(id) ON DELETE CASCADE,
      receipts TEXT,
      PRIMARY KEY (checkpoint, attempt)
    ) STRICT;
  `);
  const insertSource = database.prepare(`
    INSERT INTO receipt_sources VALUES (?, ?)
    ON CONFLICT(issuer) DO UPDATE SET label = excluded.label
  `);
  const insertReceipt = database.prepare(`
    INSERT INTO receipt_records VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(issuer, id) DO UPDATE SET subject = excluded.subject, type = excluded.type,
      status = excluded.status, occurredAt = excluded.occurredAt, fields = excluded.fields
  `);
  const selectSources = database.prepare(`
    SELECT source.issuer, source.label, proof.type, proof.status FROM receipt_sources AS source
    LEFT JOIN receipt_proof_types AS proof ON proof.issuer = source.issuer
    ORDER BY source.issuer, proof.type, proof.status
  `);
  const insertProofType = database.prepare('INSERT OR IGNORE INTO receipt_proof_types (issuer, type, status) VALUES (?, ?, ?)');
  // An existing practice desk can offer the built-in library proof without resetting any records.
  database.prepare(`
    INSERT OR IGNORE INTO receipt_proof_types (issuer, type, status)
    SELECT issuer, ?, ? FROM receipt_sources WHERE issuer = ?
  `).run(libraryProof.type, libraryProof.status, libraryProof.issuer);
  const issuerExists = database.prepare('SELECT 1 FROM receipt_sources WHERE issuer = ?');
  const scopedReceipts = database.prepare(`
    SELECT id, issuer, subject, type, status, occurredAt
    FROM receipt_records WHERE issuer = ? AND subject = ? ORDER BY occurredAt, id
  `);
  const insertRead = database.prepare('INSERT INTO receipt_reads (issuer, subject, checkedAt) VALUES (?, ?, ?)');
  const offline = database.prepare('SELECT 1 FROM receipt_offline WHERE issuer = ?');
  const failRead = database.prepare('INSERT INTO receipt_failed_reads VALUES (?)');
  const priorCheck = database.prepare(`
    SELECT saved.binding, saved.receipts, native.issuer, native.subject, native.checkedAt
    FROM receipt_checkpoint_reads AS saved JOIN receipt_reads AS native ON native.id = saved.readId
    WHERE saved.checkpoint = ? AND saved.attempt = ?
  `);
  const saveCheck = database.prepare('INSERT INTO receipt_checkpoint_reads VALUES (?, ?, ?, ?, ?)');
  function sources() {
    const catalog = [];
    for (const { issuer, label, type, status } of selectSources.all()) {
      if (catalog.at(-1)?.issuer !== issuer) catalog.push({ issuer, label });
      if (type !== null) (catalog.at(-1).proofTypes ??= []).push({ type, status });
    }
    return catalog;
  }

  function transaction(action) {
    database.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      database.exec('COMMIT');
      return result;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }

  function putSource({ issuer, label }) {
    if (typeof label !== 'string' || !label.trim() || label.trim().length > 100) {
      throw new ReceiptPlanError('Enter a source label with up to 100 characters.');
    }
    const source = { issuer: receiptIdentifier(issuer, 'an issuer identifier'), label: label.trim() };
    insertSource.run(source.issuer, source.label);
    return source;
  }

  function putProofType({ issuer, type, status }) {
    const proof = {
      issuer: receiptIdentifier(issuer, 'an issuer identifier'),
      type: receiptIdentifier(type, 'a record type'),
      status: receiptIdentifier(status, 'a record status')
    };
    if (!issuerExists.get(proof.issuer)) throw new ReceiptPlanError('Register the issuer before adding its proof types.');
    insertProofType.run(proof.issuer, proof.type, proof.status);
    return proof;
  }

  function scopedRead(scope, authorize, replay) {
    const issuer = receiptIdentifier(scope.issuer, 'an issuer identifier');
    const subject = receiptIdentifier(scope.subject, 'a subject reference');
    return transaction(() => {
      const now = clock();
      if (authorize && authorize(now) !== true) return { status: 'denied' };
      if (!issuerExists.get(issuer)) throw new ReceiptPlanError('This issuer has no registered receipt source.');
      if (replay) {
        const prior = priorCheck.get(replay.key, replay.attempt);
        if (prior) {
          if (prior.issuer !== issuer || prior.subject !== subject || prior.binding !== replay.binding ||
              !(evidenceInstant(prior.checkedAt) <= +now)) {
            return { status: 'superseded' };
          }
          return prior.receipts === null ? { status: 'unavailable' }
            : { status: 'checked', receipts: JSON.parse(prior.receipts), checkedAt: prior.checkedAt };
        }
      }
      const checkedAt = now.toISOString();
      const { lastInsertRowid: readId } = insertRead.run(issuer, subject, checkedAt);
      const receipts = offline.get(issuer) ? null : scopedReceipts.all(issuer, subject).map(row => ({ ...row }));
      if (receipts === null) failRead.run(readId);
      if (replay) saveCheck.run(replay.key, replay.attempt, replay.binding, readId, receipts === null ? null : JSON.stringify(receipts));
      return receipts === null ? { status: 'unavailable' } : { status: 'checked', receipts, checkedAt };
    });
  }

  return {
    putSource,
    putProofType,
    setAvailable(input, available) {
      const issuer = receiptIdentifier(input, 'an issuer identifier');
      if (typeof available !== 'boolean') throw new ReceiptPlanError('Choose whether this receipt source is available.');
      if (!issuerExists.get(issuer)) throw new ReceiptPlanError('Register the issuer before changing its availability.');
      if (available) database.prepare('DELETE FROM receipt_offline WHERE issuer = ?').run(issuer);
      else database.prepare('INSERT OR IGNORE INTO receipt_offline VALUES (?)').run(issuer);
      return { issuer, available };
    },
    putReceipt(receipt) {
      const issuer = receiptIdentifier(receipt.issuer, 'an issuer identifier');
      const subject = receiptIdentifier(receipt.subject, 'a subject reference');
      const type = receiptIdentifier(receipt.type, 'a record type');
      const status = receiptIdentifier(receipt.status, 'a record status');
      const id = receiptIdentifier(receipt.id, 'a receipt identifier');
      if (!issuerExists.get(issuer)) throw new ReceiptPlanError('Register this issuer before publishing a receipt.');
      const fields = receipt.fields === undefined ? null : JSON.stringify(receipt.fields);
      insertReceipt.run(issuer, id, subject, type, status, receipt.occurredAt, fields);
      return { issuer, id, subject, type, status, occurredAt: receipt.occurredAt };
    },
    read(scope) {
      const read = scopedRead(scope);
      if (read.status === 'unavailable') throw new ReceiptFeedUnavailable('The receipt issuer could not be reached.');
      return read.receipts;
    },
    readForCheck(scope, { authorize, replay }) {
      if (typeof authorize !== 'function') throw new ReceiptPlanError('Confirm the current grant before reading this receipt.');
      return scopedRead(scope, authorize, replay);
    },
    sources,
    reset() {
      transaction(() => {
        database.exec('DELETE FROM receipt_reads; DELETE FROM receipt_records; DELETE FROM receipt_sources;');
        putSource(practiceReceiptSource);
        putProofType(libraryProof);
      });
    },
    inspect: () => ({
      sources: sources(),
      receipts: database.prepare('SELECT * FROM receipt_records ORDER BY issuer, subject, occurredAt, id').all().map(receiptRecord),
      reads: database.prepare(`
        SELECT issuer, subject, checkedAt, failed.readId IS NOT NULL AS unavailable FROM receipt_reads
        LEFT JOIN receipt_failed_reads AS failed ON failed.readId = receipt_reads.id ORDER BY receipt_reads.id
      `).all().map(({ unavailable, ...read }) => unavailable ? { ...read, status: 'unavailable' } : read)
    }),
    close: () => database.close()
  };
}

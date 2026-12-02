import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { openDatabase } from './sqlite.mjs';

export const districtSource = Object.freeze({ issuer: 'district-practice', label: 'Practice district office' });
export const districtProof = Object.freeze({ type: 'district-verification', status: 'verified' });

export function openNoticeEvidence(dataDir) {
  const database = openDatabase(join(dataDir, 'notice-evidence.sqlite'));
  database.exec(`
    CREATE TABLE IF NOT EXISTS notice_checks (
      desk TEXT NOT NULL,
      id TEXT NOT NULL,
      source TEXT NOT NULL,
      mode TEXT NOT NULL,
      checkedAt TEXT NOT NULL,
      record TEXT NOT NULL,
      PRIMARY KEY (desk, id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS latest_notice_check ON notice_checks (desk, mode, source, checkedAt);
  `);
  // Replace an identical snapshot so a repeat at the same clock instant still becomes the latest attempt.
  const insert = database.prepare('INSERT OR REPLACE INTO notice_checks VALUES (?, ?, ?, ?, ?, ?)');
  const find = database.prepare('SELECT record FROM notice_checks WHERE desk = ? AND mode = ? AND id = ?');
  const latest = database.prepare(`
    WITH ranked AS (
      SELECT record, ROW_NUMBER() OVER (PARTITION BY source ORDER BY rowid DESC) AS position
      FROM notice_checks WHERE desk = ? AND mode = ?
    )
    SELECT record FROM ranked WHERE position = 1
  `);
  const read = row => row && JSON.parse(row.record);
  return {
    record(desk, result) {
      const id = createHash('sha256').update(JSON.stringify(result)).digest('hex');
      const snapshot = { ...result, id };
      insert.run(desk, id, result.sourceId, result.mode, result.checkedAt, JSON.stringify(snapshot));
      return snapshot;
    },
    find: (desk, mode, id) => read(find.get(desk, mode, id)),
    latest: (desk, mode) => latest.all(desk, mode).map(read),
    close: () => database.close()
  };
}

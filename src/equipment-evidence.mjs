import { join } from 'node:path';
import { openDatabase } from './sqlite.mjs';

export function openEquipmentEvidence(dataDir) {
  const database = openDatabase(join(dataDir, 'equipment-evidence.sqlite'));
  database.exec(`
    CREATE TABLE IF NOT EXISTS equipment_readbacks (
      desk TEXT NOT NULL,
      scope TEXT NOT NULL,
      kind TEXT NOT NULL,
      at TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (desk, scope, kind)
    ) STRICT;
  `);
  const write = database.prepare(`
    INSERT INTO equipment_readbacks VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (desk, scope, kind) DO UPDATE SET at = excluded.at, value = excluded.value
    WHERE excluded.at >= equipment_readbacks.at
  `);
  const read = database.prepare('SELECT kind, value FROM equipment_readbacks WHERE desk = ? AND scope = ?');
  function current(desk, scope) {
    const saved = Object.fromEntries(read.all(desk, scope).map(({ kind, value }) => [kind, JSON.parse(value)]));
    return {
      latest: saved.latest ?? null,
      lastSuccessfulAt: saved.lastSuccessfulAt ?? null,
      lastConnectionEvent: saved.lastConnectionEvent ?? null
    };
  }
  return {
    current,
    record(desk, scope, result) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const { checkedAt, observedAt, status } = result;
        write.run(desk, scope, 'latest', checkedAt, JSON.stringify(result));
        if (status !== 'unavailable') {
          write.run(desk, scope, 'lastSuccessfulAt', checkedAt, JSON.stringify(checkedAt));
        }
        if ((status === 'ready' || status === 'needs-attention') && observedAt) {
          write.run(desk, scope, 'lastConnectionEvent', observedAt, JSON.stringify({ status, observedAt }));
        }
        const saved = current(desk, scope);
        database.exec('COMMIT');
        return saved;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => database.close()
  };
}

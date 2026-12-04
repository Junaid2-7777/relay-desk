import { createHash } from 'node:crypto';

// The caller holds the private desk transaction for each preview or deletion.
export function openPrivateDeletion(database) {
  database.exec(`CREATE TABLE IF NOT EXISTS private_deletions (
    id TEXT PRIMARY KEY, token TEXT NOT NULL
  ) STRICT`);
  const receipt = database.prepare('SELECT token FROM private_deletions WHERE id = ?');
  const entry = database.prepare(`
    SELECT e.record, d.draftRevision, (SELECT COUNT(*) FROM errand_updates u WHERE u.errandId = e.id) AS updates
    FROM visible_errands e LEFT JOIN local_drafts d ON d.errandId = e.id WHERE e.id = ?
  `);
  const remove = database.prepare('DELETE FROM errands WHERE id = ?');
  const remember = database.prepare('INSERT OR REPLACE INTO private_deletions (id, token) VALUES (?, ?)');
  const lastToken = id => receipt.get(id)?.token;

  function preview(id, context) {
    const row = entry.get(id);
    if (!row) return null;
    const { goal, privateRefund, resolutionHistory = [] } = JSON.parse(row.record);
    const token = createHash('sha256').update(JSON.stringify([context, id, row, lastToken(id)])).digest('hex');
    return { goal, updates: row.updates, hasDraft: row.draftRevision !== null, reports: resolutionHistory.length,
      ...(privateRefund && { creditReports: privateRefund.events.length }), token };
  }

  return {
    lastToken,
    preview,
    apply(id, token, context) {
      const current = preview(id, context);
      if (!current) return lastToken(id) === token;
      if (current.token !== token) return false;
      remove.run(id); // The draft, follow-up entries and saved request reference cascade.
      remember.run(id, token);
      return true;
    }
  };
}

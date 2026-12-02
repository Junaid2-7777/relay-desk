export function privateSnapshotErrand({ record, text, draftRevision }) {
  const {
    id, revision, kind, note, goal, checkDate = null, merchantDeadline = null, owner = null, status, stoppedStatus,
    resolutionHistory = []
  } = JSON.parse(record);
  return {
    id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status,
    ...(stoppedStatus !== undefined && { stoppedStatus }),
    updates: [],
    draft: draftRevision === null ? null : { text, draftRevision },
    resolutionHistory: resolutionHistory.map(({ choice, source, recordedAt, reportedOn, revision, text }) => ({
      choice, source, recordedAt, reportedOn, revision, ...(text !== undefined && { text })
    }))
  };
}

export function readPrivateExport(database, clock, checkDeskContext) {
  database.exec('BEGIN');
  try {
    checkDeskContext();
    const rows = database.prepare(`
      SELECT e.record, d.text, d.draftRevision
      FROM visible_errands AS e LEFT JOIN local_drafts AS d ON d.errandId = e.id
      ORDER BY e.savedOrder
    `).all();
    const exportedAt = clock().toISOString();
    const errands = rows.map(privateSnapshotErrand);
    const byId = new Map(errands.map(errand => [errand.id, errand]));
    const updates = database.prepare(`
      SELECT u.errandId, u.id, u.text, u.recordedAt
      FROM errand_updates AS u JOIN visible_errands AS e ON e.id = u.errandId
      ORDER BY u.rowid
    `).all();
    for (const { errandId, id, text, recordedAt } of updates) {
      byId.get(errandId).updates.push({ id, text, recordedAt });
    }
    database.exec('COMMIT');
    return { format: 'relay-desk-private', version: 1, exportedAt, errands };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

// Read private TEXT as BLOB because Node 24.0.0 truncates TEXT at an embedded NUL.
export function decodePrivateText(row) {
  return { ...row, text: Buffer.from(row.text).toString('utf8') };
}

export function decodePrivateUpdate({ id, text, recordedAt, nextCheckDate }) {
  return { ...decodePrivateText({ id, text }), recordedAt, ...(nextCheckDate !== null && { nextCheckDate }) };
}

export function privateSnapshotErrand({ record, text, draftRevision }) {
  const {
    id, revision, kind, note, goal, checkDate = null, merchantDeadline = null, owner = null, status, stoppedStatus,
    doneWhen, privateRefund, resolutionHistory = []
  } = JSON.parse(record);
  return {
    id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status,
    ...(doneWhen !== undefined && { doneWhen }),
    ...(privateRefund && { privateRefund }),
    ...(stoppedStatus !== undefined && { stoppedStatus }),
    updates: [],
    draft: draftRevision === null ? null : decodePrivateText({ text, draftRevision }),
    resolutionHistory: resolutionHistory.map(({ choice, source, recordedAt, reportedOn, revision, text, timeZone }) => ({
      choice, source, recordedAt, reportedOn, revision, ...(timeZone !== undefined && { timeZone }), ...(text !== undefined && { text })
    }))
  };
}

export function readPrivateExport(database, clock, checkDeskContext) {
  database.exec('BEGIN');
  try {
    checkDeskContext();
    const rows = database.prepare(`
      SELECT e.record, CAST(d.text AS BLOB) AS text, d.draftRevision
      FROM visible_errands AS e LEFT JOIN local_drafts AS d ON d.errandId = e.id
      ORDER BY e.savedOrder
    `).all();
    const exportedAt = clock().toISOString();
    const errands = rows.map(privateSnapshotErrand);
    const byId = new Map(errands.map(errand => [errand.id, errand]));
    const updates = database.prepare(`
      SELECT u.errandId, u.id, CAST(u.text AS BLOB) AS text, u.recordedAt, u.nextCheckDate
      FROM errand_updates AS u JOIN visible_errands AS e ON e.id = u.errandId
      ORDER BY u.rowid
    `).all();
    let version = errands.some(errand => errand.doneWhen !== undefined || errand.resolutionHistory.some(event => event.timeZone)) ? 3 : 1;
    if (errands.some(errand => errand.privateRefund)) version = 4;
    for (const { errandId, ...update } of updates) {
      if (update.nextCheckDate !== null) version = Math.max(version, 2);
      byId.get(errandId).updates.push(decodePrivateUpdate(update));
    }
    database.exec('COMMIT');
    return { format: 'relay-desk-private', version, exportedAt, errands };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

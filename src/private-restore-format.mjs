import { dayInZone, normalizeTimeZone, practiceTimeZone } from '../shared/evidence-time.mjs';
import { validPaise, validRefundReference } from '../shared/private-refund.mjs';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
const calendarDay = /^\d{4}-\d{2}-\d{2}$/u;
const utcTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const kinds = new Set(['errand', 'refund']);
const statuses = new Set(['open', 'resolved', 'stopped']);
const maxErrands = 10_000;
const maxHistoryRows = 25_000;

export class PrivateRestoreFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PrivateRestoreFormatError';
    this.status = 400;
    this.code = 'private-restore-invalid';
  }
}

function invalid(message) {
  throw new PrivateRestoreFormatError(message);
}

function fields(value, label, required, optional = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(`${label} must be an object.`);
  if (required.some(key => !Object.hasOwn(value, key))) invalid(`${label} is missing a required field.`);
  if (Object.keys(value).some(key => !required.includes(key) && !optional.includes(key))) {
    invalid(`${label} contains a field outside this export format.`);
  }
}

function validateId(value, label) {
  if (typeof value !== 'string' || value.length !== 36 || !uuid.test(value)) invalid(`${label} must be a saved reference.`);
}

function validateText(value, label, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    invalid(`${label} must contain up to ${limit} characters.`);
  }
}

function validateRevision(value, label) {
  if (!Number.isSafeInteger(value) || value < 1 || value === Number.MAX_SAFE_INTEGER) {
    invalid(`${label} must be a valid saved revision.`);
  }
}

function validateDate(value, label) {
  const date = typeof value === 'string' && calendarDay.test(value) ? new Date(value) : null;
  if (!Number.isFinite(date?.getTime()) || date.toISOString().slice(0, 10) !== value) {
    invalid(`${label} must be a calendar date.`);
  }
}

function validateTimestamp(value, label) {
  const instant = typeof value === 'string' && utcTimestamp.test(value) ? new Date(value) : null;
  if (!Number.isFinite(instant?.getTime()) || instant.toISOString() !== value) invalid(`${label} must be a UTC timestamp.`);
  return instant;
}

function validateUpdate(value, label, seen, version) {
  fields(value, label, ['id', 'text', 'recordedAt'], version >= 2 ? ['nextCheckDate'] : []);
  const { id, text, recordedAt, nextCheckDate } = value;
  validateId(id, `${label} ID`);
  if (id !== id.toLowerCase()) invalid(`${label} must use its original update ID.`);
  if (seen.has(id)) invalid('The file contains a duplicate update reference.');
  seen.add(id);
  validateText(text, `${label} text`, 2000);
  validateTimestamp(recordedAt, `${label} saved time`);
  if (Object.hasOwn(value, 'nextCheckDate')) validateDate(nextCheckDate, `${label} next check date`);
  return { id, text, recordedAt, ...(nextCheckDate !== undefined && { nextCheckDate }) };
}

function validateDraft(value, label) {
  if (value === null) return null;
  fields(value, label, ['text', 'draftRevision']);
  const { text, draftRevision } = value;
  validateText(text, `${label} text`, 8000);
  validateRevision(draftRevision, `${label} revision`);
  return { text, draftRevision };
}

function validateResolution(value, label, errandRevision, previous, version) {
  fields(value, label, ['choice', 'source', 'recordedAt', 'reportedOn', 'revision'], version >= 3 ? ['text', 'timeZone'] : ['text']);
  const { choice, source, recordedAt, reportedOn, revision, text, timeZone } = value;
  const expected = previous?.choice === 'resolve' ? 'reopen' : 'resolve';
  if (choice !== expected || source !== 'user') invalid(`${label} must continue the sequence of personal resolution reports.`);
  validateRevision(revision, `${label} revision`);
  if (revision <= (previous?.revision ?? 1) || revision > errandRevision) {
    invalid(`${label} does not match the errand's revision history.`);
  }
  validateDate(reportedOn, `${label} report date`);
  const zone = timeZone === undefined ? practiceTimeZone : normalizeTimeZone(timeZone);
  if (!zone) invalid(`${label} must use a valid time zone.`);
  const savedDay = dayInZone(validateTimestamp(recordedAt, `${label} saved time`), zone);
  if (reportedOn > savedDay || (choice === 'reopen' && (reportedOn !== savedDay || Object.hasOwn(value, 'text')))) {
    invalid(`${label} does not match the recorded resolution action.`);
  }
  if (Object.hasOwn(value, 'text')) validateText(text, `${label} text`, 500);
  return { choice, source, recordedAt, reportedOn, revision, ...(timeZone !== undefined && { timeZone }), ...(text !== undefined && { text }) };
}

function validatePrivateRefund(scope, label, record) {
  fields(scope, label, ['reference', 'currency', 'expectedMinor', 'events']);
  if (record.kind !== 'refund' || scope.currency !== 'INR' || !validRefundReference(scope.reference) ||
      !validPaise(scope.expectedMinor) || scope.expectedMinor === 0) invalid(`${label} must describe one INR return.`);
  const amounts = new Map();
  const events = [];
  const resolutionRevisions = new Set(record.resolutionHistory.map(event => event?.revision));
  let previousRevision = 2;
  let total = 0;
  for (const event of scope.events) {
    fields(event, label, ['choice', 'receipt', 'amountMinor', 'source', 'recordedAt', 'revision']);
    const { choice, receipt, amountMinor, source, revision } = event;
    if (!validRefundReference(receipt) || !validPaise(amountMinor) || source !== 'user') invalid(`${label} needs a personal credit report.`);
    validateTimestamp(event.recordedAt, `${label} saved time`);
    validateRevision(revision, label);
    if (revision <= previousRevision || revision > record.revision || resolutionRevisions.has(revision)) invalid(`${label} has an invalid history revision.`);
    previousRevision = revision;
    const key = receipt.toUpperCase();
    const previous = amounts.get(key);
    if (choice !== (previous === undefined ? 'record' : 'correct') || (choice === 'record' && !amountMinor)) {
      invalid(`${label} must record each receipt before applying corrections.`);
    }
    total += amountMinor - (previous ?? 0);
    if (!validPaise(total)) invalid(`${label} total is outside the supported range.`);
    amounts.set(key, amountMinor);
    events.push({ choice, receipt, amountMinor, source, recordedAt: event.recordedAt, revision });
  }
  return { reference: scope.reference, currency: scope.currency, expectedMinor: scope.expectedMinor, events };
}

export function validatePrivateSnapshot(input) {
  fields(input, 'The restore file', ['format', 'version', 'exportedAt', 'errands']);
  const { format, version, exportedAt } = input;
  if (format !== 'relay-desk-private' || ![1, 2, 3, 4].includes(version)) {
    invalid('Choose a version 1 through 4 Relay Desk private export.');
  }
  validateTimestamp(exportedAt, 'The export time');
  if (!Array.isArray(input.errands) || input.errands.length > maxErrands) {
    invalid(`Choose an export with up to ${maxErrands.toLocaleString('en-IN')} errands.`);
  }

  const seenErrands = new Set();
  const seenUpdates = new Set();
  let historyRows = 0;
  const errands = Array.from(input.errands, (value, index) => {
    const label = `Errand ${index + 1}`;
    fields(value, label, [
      'id', 'revision', 'kind', 'note', 'goal', 'checkDate', 'merchantDeadline', 'owner', 'status',
      'updates', 'draft', 'resolutionHistory'
    ], ['stoppedStatus', ...(version >= 3 ? ['doneWhen'] : []), ...(version >= 4 ? ['privateRefund'] : [])]);
    const { id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status, stoppedStatus, doneWhen } = value;
    validateId(id, `${label} ID`);
    if (seenErrands.has(id)) invalid('The file contains a duplicate errand reference.');
    seenErrands.add(id);
    validateRevision(revision, `${label} revision`);
    if (!kinds.has(kind) || !statuses.has(status) ||
        (Object.hasOwn(value, 'stoppedStatus') && (status !== 'stopped' || stoppedStatus !== 'open'))) {
      invalid(`${label} must describe a private errand and its current tracking state.`);
    }
    validateText(note, `${label} note`, 4000);
    validateText(goal, `${label} goal`, 4000);
    if (Object.hasOwn(value, 'doneWhen')) validateText(doneWhen, `${label} completion condition`, 500);
    if (owner !== null) validateText(owner, `${label} owner`, 4000);
    if (checkDate !== null) validateDate(checkDate, `${label} check date`);
    if (merchantDeadline !== null) validateDate(merchantDeadline, `${label} merchant deadline`);
    if (!Array.isArray(value.updates) || !Array.isArray(value.resolutionHistory)) invalid(`${label} must list its history entries.`);
    historyRows += value.updates.length + value.resolutionHistory.length;
    if (Object.hasOwn(value, 'privateRefund')) {
      if (!Array.isArray(value.privateRefund?.events)) invalid(`${label} must list its personal credit reports.`);
      historyRows += value.privateRefund.events.length;
    }
    if (historyRows > maxHistoryRows) invalid(`Choose an export with up to ${maxHistoryRows.toLocaleString('en-IN')} history entries.`);

    const updates = Array.from(value.updates, (entry, at) => validateUpdate(entry, `${label} update ${at + 1}`, seenUpdates, version));
    const draft = validateDraft(value.draft, `${label} draft`);
    const resolutionHistory = [];
    for (const [at, entry] of value.resolutionHistory.entries()) {
      resolutionHistory.push(validateResolution(entry, `${label} report ${at + 1}`, revision, resolutionHistory.at(-1), version));
    }
    if ((status === 'resolved') !== (resolutionHistory.at(-1)?.choice === 'resolve')) {
      invalid(`${label} status does not match its last resolution report.`);
    }
    return {
      id, revision, kind, note, goal, checkDate, merchantDeadline, owner, status,
      ...(doneWhen !== undefined && { doneWhen }),
      ...(value.privateRefund && { privateRefund: validatePrivateRefund(value.privateRefund, label, value) }),
      ...(stoppedStatus !== undefined && { stoppedStatus }), updates, draft, resolutionHistory
    };
  });
  return { format, version, exportedAt, errands };
}

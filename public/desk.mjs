import { grantActiveAt, grantStateAt, orderChecks, reviewNeeded } from '../shared/brief-order.mjs';
import { evidenceInstant, kolkataDay } from '../shared/evidence-time.mjs';
import { privateDueState } from '../shared/private-portfolio.mjs';
import { action, addText, fact, money, renderHousehold, renderPracticeSetup, statusLabel } from './household.mjs';
import { bindSourceChecks, showPublicNotice } from './source-checks.mjs';
import { bindPrivateClock, bindPrivateZone } from './private-clock.mjs';
import { bindPrivateRestore } from './private-restore.mjs';
import { renderPrivateDeletion } from './private-delete.mjs';
import { renderPrivateRefund } from './private-refund.mjs';
import { bindPrivateWorkspace } from './private-workspace.mjs';

const element = id => document.getElementById(id);
const intake = element('intake');
const intakeFields = element('intake-fields');
const review = element('review');
const noteInput = element('note');
const goalInput = element('goal');
const checkInput = element('check-date');
const conditionInput = element('done-when');
const errands = element('errands');
const errorMessage = element('intake-error');
const statusMessage = element('intake-status');
const checkpointButton = element('checkpoint');
const checkpointStatus = element('checkpoint-status');
const addErrand = element('add-errand');
const downloadErrands = element('download-errands');
const privateWorkspace = bindPrivateWorkspace(errands, request);
const privateZone = bindPrivateZone(request, refreshPrivateDay);
const startPrivateClock = bindPrivateClock(request, refreshPrivateDay, () => refreshPrivateDesk().catch(showPrivateRefreshError));
bindPrivateRestore(request, refreshPrivateDesk);
const openSourceChecks = bindSourceChecks(request, record => {
  records = [record, ...records.filter(item => item.id !== record.id)];
  showErrands(record.id);
  element(`goal-${record.id}`)?.focus();
}, startCompanyFollowup);
const format = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});
const activityFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
let updateTimeFormat;
let deskTimeZone;
let zoneRevision = -1;
const plannerLabels = new Map([
  ['recorded-response', 'Recorded responses'],
  ['n8n', 'n8n planner']
]);
let records = [];
let reviewedNote;
let suggestedGoal;
let saveRequestId;
let reviewId;
let deskTime;
let deskDay;
let deskContext;
let pagePlannerMode;
let householdMode = false;
let privateDesk = false;
let receiptSources = [];
let checking = false;
const openEdits = new Set();
const localDrafts = new Map();
const localUpdates = new Map();
const resolutionDrafts = new Map();
const pendingCheckpoints = new Map();
const editReminder = 'Finish editing your errand before checking.';

function updateCheckpointButton() {
  checkpointButton.disabled = checking || Boolean(openEdits.size);
  if (householdMode && openEdits.size && !checking) checkpointStatus.textContent = editReminder;
  else if (checkpointStatus.textContent === editReminder) checkpointStatus.textContent = '';
}

const dateLabel = value => format.format(new Date(value));
const checkLabel = due => due === 'today' ? 'Check today' : due === 'overdue' ? 'Check overdue' : 'Your check date';

function showDeskDay(today, now) {
  deskTime = now;
  deskDay = today;
  const label = element('today');
  label.dateTime = today;
  label.textContent = dateLabel(today);
}

function applyPrivateZone(reading) {
  if (deskTimeZone !== reading.timeZone) {
    deskTimeZone = reading.timeZone;
    updateTimeFormat = new Intl.DateTimeFormat('en-IN', {
      year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: deskTimeZone, timeZoneName: 'short'
    });
    for (const label of errands.querySelectorAll('time[data-private-saved]')) {
      label.textContent = label.dataset.privateSaved + updateTimeFormat.format(new Date(label.dateTime));
    }
  }
  zoneRevision = reading.timeZoneRevision;
  privateZone.show(reading);
}

function refreshPrivateDay(reading) {
  if (reading.timeZoneRevision < zoneRevision ||
      (reading.timeZoneRevision === zoneRevision && evidenceInstant(reading.now) < evidenceInstant(deskTime))) return;
  const { today, now } = reading;
  applyPrivateZone(reading);
  showDeskDay(today, now);
  for (const record of records) {
    const card = element(`errand-${record.id}`);
    if (!card) continue;
    const due = privateDueState(record, today);
    card.dataset.day = today;
    card.querySelector('[data-private-check-label]').textContent = checkLabel(due);
    for (const part of card.querySelectorAll('[data-private-next-step]')) part.hidden = !due;
    const reportDate = card.querySelector('[data-private-report-date]');
    if (reportDate) {
      reportDate.max = today;
      if (!reportDate.hasAttribute('data-explicit-report-date')) reportDate.value = today;
    }
  }
  privateWorkspace.update(records, today, true);
}

async function request(path, { method = 'GET', body, file, previewToken } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(body === undefined && !file ? {} : { 'Content-Type': 'application/json' }),
        ...(deskContext === undefined ? {} : { 'X-Relay-Desk': deskContext }),
        ...(previewToken === undefined ? {} : { 'X-Relay-Restore': previewToken })
      },
      body: file ?? (body === undefined ? undefined : JSON.stringify(body))
    });
  } catch {
    throw new Error('The desk could not be reached. Check that Relay Desk is running and try again.');
  }
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { code: result.code, status: response.status });
  const actionTime = response.headers.get('X-Relay-Desk-Time');
  const actionInstant = evidenceInstant(actionTime);
  if (actionInstant > evidenceInstant(deskTime)) showDeskDay(kolkataDay(new Date(actionInstant)), actionTime);
  if (path === '/api/desk' || path === '/api/checkpoint') {
    if (typeof result.deskContext !== 'string' || !result.deskContext ||
        (deskContext !== undefined && result.deskContext !== deskContext)) {
      throw new Error('The desk changed. Reload the page before continuing.');
    }
    deskContext ??= result.deskContext;
  }
  return result;
}

async function requestCheckpoint(path, { revision } = {}) {
  const key = `${deskContext}:${path}`;
  const pending = pendingCheckpoints.get(key);
  const attempt = pending && pending.revision === revision ? pending : { checkpointId: crypto.randomUUID(), revision };
  pendingCheckpoints.set(key, attempt);
  const result = await request(path, { method: 'POST', body: attempt });
  if (pendingCheckpoints.get(key) === attempt) pendingCheckpoints.delete(key);
  return result;
}

downloadErrands.addEventListener('click', async () => {
  if (downloadErrands.getAttribute('aria-disabled') === 'true') return;
  const status = element('download-status');
  downloadErrands.setAttribute('aria-disabled', 'true');
  status.textContent = 'Preparing your file…';
  const count = records.length;
  const stopped = records.filter(record => record.status === 'stopped').length;
  try {
    const snapshot = await request('/api/private/export');
    if (snapshot.errands.length !== count || snapshot.errands.filter(record => record.status === 'stopped').length !== stopped) {
      await reloadAfterRestore();
      status.textContent = 'The saved list changed. Review the new count and choose Download again.';
      return;
    }
    const file = new Blob([JSON.stringify(snapshot, null, 2), '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relay-desk-private-${snapshot.exportedAt.slice(0, 10)}.json`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Download started.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    downloadErrands.removeAttribute('aria-disabled');
  }
});

function validate(fields, message) {
  for (const [field, errorText] of fields) {
    field.removeAttribute('aria-invalid');
    const invalid = field.required ? !field.value.trim() : field.validity.badInput;
    if (!invalid) continue;
    field.setAttribute('aria-invalid', 'true');
    message.textContent = errorText;
    field.focus();
    return false;
  }
  return true;
}

function restoreFocus(control) {
  if (document.activeElement === document.body) control?.focus();
}

function renderPrivateResolution(panel, record, cardControls, replaceCard) {
  const { id, status, resolutionHistory = [] } = record;
  if (resolutionHistory.length) {
    const history = document.createElement('details');
    history.className = 'source updates';
    addText(history, 'summary', 'Resolution history');
    const entries = document.createElement('ol');
    for (const event of resolutionHistory) {
      const item = document.createElement('li');
      const label = event.choice === 'resolve' ? 'You reported this resolved' : 'You reopened this errand';
      addText(item, 'p', `${label} · ${dateLabel(event.reportedOn)}`);
      if (event.text) addText(item, 'p', event.text);
      const saved = addText(item, 'time', `Saved ${updateTimeFormat.format(new Date(event.recordedAt))}`);
      saved.dateTime = event.recordedAt;
      saved.dataset.privateSaved = 'Saved ';
      entries.append(item);
    }
    history.append(entries);
    panel.append(history);
  }
  if (status !== 'open' && status !== 'resolved') return;
  const resolving = status === 'open';
  const details = document.createElement(resolving ? 'details' : 'div');
  const draft = resolutionDrafts.get(id) ?? {};
  const form = document.createElement('form');
  let account, date;
  if (resolving) {
    details.className = 'source evidence';
    addText(details, 'summary', 'Mark resolved');
    addText(details, 'p', 'Save your own account of the outcome. You can reopen the errand later.');
    account = document.createElement('textarea');
    account.id = `resolution-note-${id}`;
    account.rows = 2;
    account.maxLength = 500;
    account.value = draft.text ?? '';
    addText(form, 'label', 'What did you see? (optional)').htmlFor = account.id;
    form.append(account);
    date = document.createElement('input');
    date.id = `resolution-date-${id}`;
    date.type = 'date';
    date.dataset.privateReportDate = '';
    if (draft.reportedOn !== undefined) date.dataset.explicitReportDate = '';
    date.max = deskDay;
    date.value = draft.reportedOn ?? deskDay;
    addText(form, 'label', 'Date of your report').htmlFor = date.id;
    form.append(date);
    form.addEventListener('input', event => {
      if (event.target === date) date.dataset.explicitReportDate = '';
      resolutionDrafts.set(id, {
        text: account.value,
        reportedOn: date.hasAttribute('data-explicit-report-date') ? date.value : undefined,
        open: true
      });
    });
    details.open = Boolean(draft.open);
  }
  const submit = addText(form, 'button', resolving ? 'Save resolution' : 'Reopen errand');
  submit.type = 'submit';
  const failure = addText(form, 'p', '');
  failure.setAttribute('role', 'alert');
  const refresh = action(form, 'Review latest errand', async () => {
    try {
      const current = (await request('/api/desk')).errands.find(item => item.id === id);
      if (current) replaceCard(current);
    } catch (error) {
      failure.textContent = error.message;
    }
  });
  refresh.hidden = true;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const controls = [panel, ...cardControls].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    submit.disabled = true;
    failure.textContent = '';
    try {
      const body = { choice: resolving ? 'resolve' : 'reopen', revision: record.revision };
      if (resolving) Object.assign(body, { text: account.value, reportedOn: date.value });
      const result = await request(`/api/errands/${id}/resolution`, { method: 'POST', body });
      resolutionDrafts.delete(id);
      replaceCard(result);
    } catch (error) {
      failure.textContent = error.message;
      controls.forEach(control => { control.disabled = false; });
      refresh.hidden = error.code !== 'resolution-conflict';
      submit.disabled = !refresh.hidden;
      (refresh.hidden ? submit : refresh).focus();
    }
  });
  details.append(form);
  panel.append(details);
}

function renderPrivateUpdates(panel, record, cardControls, replaceCard) {
  const { id, status } = record;
  const path = `/api/errands/${id}/updates`;
  const state = localUpdates.get(id) ?? { open: false, text: '', nextCheckDate: '', requestId: null };
  localUpdates.set(id, state);

  const details = document.createElement('details');
  details.className = 'source updates';
  const summary = addText(details, 'summary', status === 'open' ? 'Record what happened' : 'Follow-up history');
  addText(details, 'p', status === 'open' ? 'Save an update and keep the errand open.' : 'Your updates, saved on this computer.');
  const history = document.createElement('ol');
  history.hidden = true;
  details.append(history);
  const message = addText(details, 'p', '');
  message.setAttribute('role', 'status');
  const dateFeedback = addText(details, 'p', state.dateFeedback ?? '');
  dateFeedback.className = 'update-date-feedback';
  dateFeedback.setAttribute('role', 'status');
  dateFeedback.tabIndex = -1;
  const failure = addText(details, 'p', '');
  failure.setAttribute('role', 'alert');
  const retry = action(details, 'Retry loading updates', () => load({ fromRetry: true }));
  retry.hidden = true;

  let form, input, nextCheck, save;
  let updates = [];
  let loadVersion = 0;
  let saving = false;

  function showHistory() {
    history.replaceChildren(...updates.map(({ text, recordedAt, nextCheckDate }) => {
      const entry = document.createElement('li');
      const at = evidenceInstant(recordedAt);
      if (Number.isFinite(at)) {
        const saved = addText(entry, 'time', updateTimeFormat.format(at));
        saved.dateTime = recordedAt;
        saved.dataset.privateSaved = '';
      }
      addText(entry, 'p', text);
      if (nextCheckDate) addText(entry, 'p', `Check date chosen with this update: ${dateLabel(nextCheckDate)}`);
      return entry;
    }));
    history.hidden = updates.length === 0;
  }

  function showError(error) {
    message.textContent = '';
    failure.textContent = error.message;
    if (error.code !== 'desk-context-changed') return;
    updates = [];
    showHistory();
    state.text = '';
    state.nextCheckDate = '';
    dateFeedback.textContent = state.dateFeedback = '';
    state.requestId = null;
    if (form) {
      form.hidden = true;
      input.value = '';
      nextCheck.value = '';
    }
  }

  async function load({ fromRetry = false, saved = false } = {}) {
    const version = ++loadVersion;
    const current = () => version === loadVersion && details.open && details.isConnected;
    retry.hidden = true;
    if (!saved) {
      updates = [];
      showHistory();
      if (form) form.hidden = true;
      message.textContent = 'Loading your updates…';
    }
    failure.textContent = '';
    try {
      const loaded = await request(path);
      if (!current()) return;
      updates = loaded.updates;
      showHistory();
      if (form) form.hidden = false;
      message.textContent = saved ? 'Update saved on this computer.' : updates.length ? '' : 'No follow-up updates yet.';
    } catch (error) {
      if (!current()) return;
      if (saved && error.code !== 'desk-context-changed') {
        message.textContent = 'Update saved. Reopen your updates to refresh the history.';
        return;
      }
      showError(error);
      retry.hidden = error.code === 'desk-context-changed';
    } finally {
      if (fromRetry && current()) restoreFocus(retry.hidden ? summary : retry);
    }
  }

  if (status === 'open') {
    form = document.createElement('form');
    form.noValidate = true;
    form.hidden = true;
    input = document.createElement('textarea');
    input.id = `update-${id}`;
    input.rows = 3;
    input.maxLength = 2000;
    input.required = true;
    input.value = state.text;
    addText(form, 'label', 'New update').htmlFor = input.id;
    form.append(input);
    nextCheck = document.createElement('input');
    nextCheck.type = 'date';
    nextCheck.id = `update-date-${id}`;
    nextCheck.value = state.nextCheckDate;
    nextCheck.setAttribute('aria-describedby', `update-date-hint-${id}`);
    const nextCheckLabel = addText(form, 'label', 'Next check');
    nextCheckLabel.htmlFor = nextCheck.id;
    addText(nextCheckLabel, 'span', 'Optional').className = 'optional';
    form.append(nextCheck);
    const dateHint = addText(form, 'p', record.checkDate
      ? `Your saved date is ${dateLabel(record.checkDate)}. Leave blank to keep it.`
      : 'Choose a date if you want this errand to appear as due when you return.');
    dateHint.id = nextCheck.getAttribute('aria-describedby');
    dateHint.className = 'hint';
    save = addText(form, 'button', 'Save update');
    save.type = 'submit';
    details.append(form);

    form.addEventListener('input', ({ target }) => {
      const key = target === input ? 'text' : 'nextCheckDate';
      if (state[key] !== target.value) state.requestId = null;
      state[key] = target.value;
      target.removeAttribute('aria-invalid');
      failure.textContent = '';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (saving || form.hidden) return;
      if (!validate([[input, 'Enter an update.'], [nextCheck, 'Choose a valid check date.']], failure)) return;
      state.requestId ??= crypto.randomUUID();
      const locked = cardControls.filter(control => !control.disabled);
      locked.forEach(control => { control.disabled = true; });
      saving = true;
      save.disabled = true;
      input.readOnly = true;
      nextCheck.readOnly = true;
      message.textContent = 'Saving update…';
      dateFeedback.textContent = state.dateFeedback = '';
      failure.textContent = '';
      let nextFocus = save;
      try {
        const body = { requestId: state.requestId, text: state.text };
        if (state.nextCheckDate) Object.assign(body, { nextCheckDate: state.nextCheckDate, revision: record.revision });
        const added = await request(path, { method: 'POST', body });
        state.requestId = null;
        input.value = state.text = '';
        nextCheck.value = state.nextCheckDate = '';
        if (added.errand) {
          const current = records.find(item => item.id === id);
          const saved = current?.revision > added.errand.revision ? current : added.errand;
          const feedback = saved.checkDate === added.nextCheckDate
            ? `Update saved. Next check ${dateLabel(added.nextCheckDate)}.`
            : 'Update saved. A later change to the check date is shown on the card.';
          state.dateFeedback = feedback;
          replaceCard(saved, false, feedback);
          return;
        }
        if (!updates.some(update => update.id === added.id)) updates.push(added);
        privateWorkspace.refreshSearch();
        showHistory();
        message.textContent = 'Update saved on this computer.';
        nextFocus = input;
        if (details.open) await load({ saved: true });
        if (form.hidden) nextFocus = summary;
      } catch (error) {
        showError(error);
        if (error.status === 409 && error.code !== 'desk-context-changed') {
          try {
            const { errands } = await request('/api/desk');
            const current = errands.find(item => item.id === id);
            if (current && details.isConnected) {
              if (current.status !== status) replaceCard(current);
              else if (error.code === 'update-date-conflict' && current.revision !== record.revision) {
                state.dateFeedback = 'This errand changed in another tab. Review the saved date below, then save your update.';
                replaceCard(current, false, state.dateFeedback);
              }
            }
          } catch (refreshError) {
            if (refreshError.code === 'desk-context-changed') showError(refreshError);
          }
        }
        if (form.hidden) nextFocus = summary;
      } finally {
        saving = false;
        save.disabled = false;
        input.readOnly = false;
        nextCheck.readOnly = false;
        locked.forEach(control => { control.disabled = false; });
        if (details.open && document.activeElement === save) nextFocus.focus();
        else if (details.open) restoreFocus(nextFocus);
      }
    });
  } else if (status === 'stopped') addText(details, 'p', 'Resume tracking to add an update.');
  else if (status === 'resolved') addText(details, 'p', 'Reopen the errand to add an update.');

  details.addEventListener('toggle', () => {
    if (!details.isConnected) return;
    state.open = details.open;
    if (details.open && !saving) load();
    else loadVersion++;
  });
  panel.append(details);
  details.open = state.open;
}

function renderPrivateDraftSave(panel, draft, state, read, write, remove, cardControls) {
  const terms = state.editable;
  const hint = addText(panel, 'p', 'Choose Save draft to keep these words on this computer. You can copy the text at any time.');
  hint.id = `${draft.id}-hint`;
  hint.className = 'hint';
  draft.setAttribute('aria-describedby', hint.id);
  draft.maxLength = 8000;
  const message = addText(panel, 'p', '');
  message.setAttribute('role', 'status');
  const comparison = document.createElement('div');
  panel.append(comparison);

  function useVersion(saved, text = saved.text) {
    state.savedText = saved.text;
    terms.draftRevision = saved.draftRevision;
    terms.saved = saved.saved;
    terms.text = draft.value = text;
    state.draftConflict = null;
    state.message = '';
    comparison.replaceChildren();
  }

  function showConflict() {
    const saved = state.draftConflict;
    if (!saved) return null;
    const details = document.createElement('details');
    details.className = 'source evidence';
    details.open = true;
    addText(details, 'summary', 'Compare drafts');
    const latest = document.createElement('textarea');
    latest.id = `${draft.id}-latest`;
    latest.rows = 4;
    latest.readOnly = true;
    latest.value = saved.text;
    addText(details, 'label', saved.saved === false ? 'The saved draft was removed' : 'Draft saved in another tab').htmlFor = latest.id;
    details.append(latest);
    const actions = document.createElement('div');
    actions.className = 'actions';
    const choose = (label, text) => action(actions, label, () => {
      useVersion(saved, text());
      update();
      draft.focus();
    });
    choose(saved.saved === false ? 'Use empty editor' : 'Load saved version', () => saved.text);
    choose('Keep editing mine', () => draft.value);
    details.append(actions);
    comparison.replaceChildren(details);
    return latest;
  }

  const save = action(panel, 'Save draft', () => changeDraft(false));
  const removal = document.createElement('details');
  removal.className = 'source';
  addText(removal, 'summary', 'Remove saved draft');
  addText(removal, 'p', 'Clear this editor and remove the saved draft from future exports. Earlier backups keep their copies.');
  const confirm = action(removal, 'Confirm draft removal', () => changeDraft(true));
  panel.append(removal);
  async function changeDraft(removing) {
    const locked = cardControls.filter(control => !control.disabled);
    locked.forEach(control => { control.disabled = true; });
    save.disabled = confirm.disabled = true;
    draft.readOnly = true;
    message.textContent = removing ? 'Removing saved draft…' : 'Saving draft…';
    let conflictFocus;
    try {
      if (removing) {
        useVersion(await remove({ draftRevision: terms.draftRevision }));
        removal.open = false;
        state.message = 'Saved draft removed from this desk.';
      } else useVersion(await write({ text: draft.value, draftRevision: terms.draftRevision }));
    } catch (error) {
      state.message = error.message;
      if (error.code === 'local-draft-conflict') {
        try {
          state.draftConflict = await read();
          state.message = 'The saved draft changed. Compare it with your edits.';
          conflictFocus = showConflict();
        } catch {
          state.message = 'Another tab saved a newer draft. Try Save draft again to compare it.';
        }
      }
    } finally {
      locked.forEach(control => { control.disabled = false; });
      draft.readOnly = false;
      update();
      confirm.disabled = false;
      restoreFocus(conflictFocus ?? (save.disabled ? draft : save));
    }
  }

  function update() {
    const dirty = draft.value !== state.savedText;
    const persisted = terms.draftRevision > 0 && terms.saved !== false;
    removal.hidden = !persisted || Boolean(state.draftConflict);
    save.disabled = Boolean(state.draftConflict) || !draft.value.trim() || (!dirty && persisted);
    message.textContent = state.message || (dirty ? 'Unsaved draft changes.' :
      persisted ? 'Draft saved on this computer.' : 'Draft ready to edit or copy.');
  }
  draft.addEventListener('input', () => {
    if (!state.draftConflict) state.message = '';
    update();
  });
  showConflict();
  update();
}

function renderRefund(panel, record, update, errorMessage, setBusy) {
  const details = document.createElement('details');
  details.className = 'source evidence';
  addText(details, 'summary', 'Refund evidence and access');
  if (record.evidence.length) {
    const receipt = record.evidence[0];
    addText(details, 'p', `Posted credit ${receipt.reference} · ${activityFormat.format(new Date(receipt.postedAt))}`);
  }
  const sources = [
    ['merchant', 'Shop thread', record.refund.thread
      ? `Read ${record.refund.thread} from ${record.refund.merchantIssuer} for ${record.refund.reference}.`
      : 'Read messages about this return.'],
    ['credits', 'Incoming credits', record.refund.account
      ? `Read incoming credits on ${record.refund.account} linked to ${record.refund.reference}.`
      : 'Read incoming credits linked to this return on the practice ledger.']
  ];
  const buttons = [];
  const active = grant => grantActiveAt(grant, deskTime);
  const run = async (endpoint, current, body) => {
    errorMessage.textContent = '';
    buttons.forEach(button => { button.disabled = true; });
    setBusy(true);
    try {
      const path = `/api/errands/${record.id}/${endpoint}`;
      const result = endpoint === 'check-refund'
        ? await requestCheckpoint(path) : await request(path, { method: 'POST', body });
      update(result);
    } catch (error) {
      errorMessage.textContent = error.message;
      buttons.forEach(button => { button.disabled = false; });
      setBusy(false);
      current.focus();
    }
  };

  for (const [key, label, scope] of sources) {
    const grant = record.refundAccess[key];
    const section = document.createElement('section');
    section.className = 'permission';
    addText(section, 'h4', label);
    addText(section, 'p', scope);
    const inactive = grantStateAt(grant, deskTime) === 'not-yet-active' ? 'Access starts later' : 'Access expired';
    const availability = {
      allowed: active(grant) ? `Allowed until ${activityFormat.format(new Date(grant.expiresAt))} IST` : inactive,
      declined: 'Access declined',
      withdrawn: 'Access withdrawn'
    };
    addText(section, 'p', availability[grant?.status] ?? 'Access available for seven days');
    const checked = record.checks[key];
    if (checked) {
      if (checked.status === 'unavailable') addText(section, 'p', 'Unable to check this source.');
      if (checked.checkedAt) addText(section, 'p', `Last successful check ${activityFormat.format(new Date(checked.checkedAt))} IST`);
      if (checked.lastEventAt) {
        const instant = evidenceInstant(checked.lastEventAt);
        addText(section, 'p', Number.isFinite(instant) ? `Last event ${activityFormat.format(instant)} IST` : 'Last event time unavailable.');
      }
    }
    if (key === 'merchant' && record.merchantEvent) {
      addText(section, 'p', record.merchantEvent.type === 'promise' ? 'Shop promised the refund.' : 'Shop updated the return.');
    }
    const row = document.createElement('div');
    row.className = 'actions';
    const choose = (text, choice) => buttons.push(action(row, text, event =>
      run('refund-access', event.currentTarget, { source: key, choice, revision: record.revision })));
    if (active(grant)) choose(`Withdraw ${label.toLowerCase()} access`, 'withdrawn');
    else {
      choose(`Allow ${label.toLowerCase()} access`, 'allowed');
      if (grant?.status !== 'declined') choose(`Decline ${label.toLowerCase()} access`, 'declined');
    }
    section.append(row);
    details.append(section);
  }
  panel.append(details);
  if (record.status !== 'verified' && record.status !== 'stopped') {
    buttons.push(action(panel, 'Check refund sources', event => run('check-refund', event.currentTarget)));
  }
}

function renderErrand(record, accessState) {
  const card = element('errand-template').content.firstElementChild.cloneNode(true);
  const part = name => card.querySelector(`[data-${name}]`);
  const { id, goal, note, kind, checkDate, merchantDeadline } = record;
  card.id = `errand-${id}`;
  card.dataset.revision = record.revision;
  card.dataset.day = deskDay;
  card.dataset.pendingFollowup = Boolean(record.pendingFollowup);
  card.dataset.visitPlanEditable = Boolean(record.visitPlanEditable);
  card.dataset.billPlanEditable = Boolean(record.billPlanEditable);
  card.dataset.accessState = accessState;
  part('goal').textContent = goal;
  part('goal').tabIndex = -1;
  part('goal').id = `goal-${id}`;
  card.setAttribute('aria-labelledby', part('goal').id);
  part('note').textContent = note;
  const originalNote = part('note').closest('details');
  if (privateDesk) originalNote.open = false;
  if (privateDesk && kind === 'refund') {
    const characters = [...note.trim().replace(/\s+/gu, ' ')];
    const excerpt = characters.slice(0, 120).join('') + (characters.length > 120 ? '…' : '');
    const preview = addText(originalNote.querySelector('summary'), 'span', excerpt);
    preview.className = 'receipt-note-preview';
    preview.id = `note-preview-${id}`;
    card.setAttribute('aria-describedby', preview.id);
    part('goal').after(originalNote);
  }
  const reviewing = reviewNeeded(record, deskTime);
  part('status').textContent = record.publicNotice && record.status !== 'stopped'
    ? (record.status === 'verified' ? 'District verification complete' : 'Waiting for the district receipt')
    : statusLabel(record, deskTime);
  if (privateDesk && record.status === 'resolved') part('status').textContent = 'Resolved by you';
  if (privateDesk && record.status === 'open' && record.privateRefund) part('status').textContent = 'Tracking your refund';
  card.classList.toggle('review-needed', reviewing);
  if (record.status === 'verified') card.querySelector('.ring').classList.add('verified');
  const due = !householdMode && privateDueState(record, deskDay);
  const billReview = record.bill && record.invoice && reviewing;
  const dates = billReview ? document.createElement('dl') : part('facts');
  if (billReview) dates.className = 'facts';
  const checkDateLabel = record.publicNotice && checkDate && record.status === 'verified'
    ? 'Originally planned check' : checkLabel(due);
  const [checkTitle] = fact(dates, checkDateLabel, checkDate ? dateLabel(checkDate) : 'Choose when to check');
  if (privateDesk) {
    checkTitle.dataset.privateCheckLabel = '';
    if (record.doneWhen) fact(dates, 'Done when', record.doneWhen);
    dates.after(part('evidence'));
  }
  if (kind === 'refund' && (due || privateDesk)) {
    for (const field of fact(part('facts'), 'What to check', 'Look for the posted credit for this return.')) {
      if (privateDesk) field.dataset.privateNextStep = '';
      field.hidden = !due;
    }
  }
  if (kind === 'refund') {
    fact(part('facts'), 'Merchant deadline', merchantDeadline ? dateLabel(merchantDeadline) : 'Unknown');
  }
  if (record.publicNotice) {
    fact(part('facts'), 'Public district deadline', dateLabel(record.publicNotice.deadline));
    const savedNote = part('note').closest('details');
    savedNote.open = false;
    savedNote.querySelector('summary').textContent = 'Follow-up you saved';
    showPublicNotice(savedNote, record.publicNotice);
  }
  const replaceCard = (result, showEvidence = false, updateFeedback = '') => {
    openEdits.delete(`setup-${id}`);
    updateCheckpointButton();
    const current = records.find(item => item.id === id);
    if (current?.revision > result.revision) result = current;
    if (current?.pendingFollowup && result.pendingFollowup === undefined && !result.queuedFollowup) {
      result = { ...result, pendingFollowup: true };
    }
    records = records.map(item => item.id === id ? result : item);
    showErrands(id);
    const updated = element(card.id);
    if (privateDesk && updated?.hidden) {
      privateWorkspace.focusResults(updateFeedback);
      return;
    }
    if (updateFeedback) {
      updated.querySelector('.update-date-feedback')?.focus();
      return;
    }
    if (showEvidence) {
      const panel = updated.querySelector('[data-evidence] details');
      panel.open = true;
      panel.querySelector('summary').focus();
    } else {
      updated.querySelector('h3').focus();
    }
  };
  if (record.refund) {
    fact(part('facts'), 'Return reference', record.refund.reference);
    if (record.practiceCase) fact(part('facts'), 'Expected refund', money(record.refund.amountMinor, record.refund.currency));
    const credits = record.checks?.credits;
    const ledgerAccess = grantStateAt(record.refundAccess?.credits, deskTime);
    const accessLabel = {
      allowed: 'Allowed for this return', withdrawn: 'Withdrawn', declined: 'Declined',
      expired: 'Expired', 'not-yet-active': 'Starts later', unasked: 'Permission needed'
    };
    fact(part('facts'), 'Ledger access', accessLabel[ledgerAccess] ?? 'Permission needed');
    if (credits?.checkedAt) {
      fact(part('facts'), 'Last successful ledger check', `${activityFormat.format(new Date(credits.checkedAt))} IST`);
    }
    if (record.evidence?.[0]) {
      fact(part('facts'), 'Verified by', `Posted credit ${record.evidence[0].reference}`);
    } else if (ledgerAccess !== 'allowed') {
      fact(part('facts'), 'Credit check', 'Paused until you allow a ledger read.');
    } else if (credits?.status === 'unavailable') {
      fact(part('facts'), 'Credit check', 'The ledger was unavailable. Try again.');
    } else {
      fact(part('facts'), 'Credit check', credits?.checkedAt
        ? 'No unique matching posted credit at the last check.' : 'Ready for its first ledger check.');
    }
    if (record.queuedFollowup) fact(part('facts'), 'Practice outbox receipt',
      `Queued ${activityFormat.format(new Date(record.queuedFollowup.queuedAt))} IST · simulator only`);
    else if (record.pendingFollowup) fact(part('facts'), 'Practice outbox', 'Original queue entry awaiting confirmation');
    if (record.status !== 'stopped') renderRefund(part('evidence'), record, result => replaceCard(result, true), part('error'), busy => {
      part('edit').disabled = busy;
      part('draft').disabled = busy;
      part('tracking').disabled = busy;
    });
  }
  const canSetUp = Object.hasOwn(record, 'practicePlan') && record.status === 'open';
  if (canSetUp) fact(part('facts'), 'Source check', 'No check agreed');
  const editableRefund = record.practiceCase && record.refund && record.status === 'open';
  if (record.visit || record.bill || record.receiptPlan || canSetUp || editableRefund) {
    const panel = part('evidence');
    const source = part('note').closest('details');
    if (record.visit || record.bill) {
      source.open = false;
      panel.after(source);
      if (billReview) panel.after(dates);
    }
    const run = async (endpoint, body, current) => {
      part('error').textContent = '';
      panel.disabled = true;
      part('edit').disabled = true;
      part('draft').disabled = true;
      part('tracking').disabled = true;
      try {
        const path = `/api/errands/${id}/${endpoint}`;
        const result = endpoint === 'check-receipt' ? await requestCheckpoint(path, body)
          : await request(path, { method: 'POST', body });
        replaceCard(result, endpoint === 'household-access');
      } catch (error) {
        part('error').textContent = error.code === 'receipt-check-conflict'
          ? 'This errand changed in another tab. Reload the desk before checking its receipt.' : error.message;
        panel.disabled = false;
        part('edit').disabled = openEdits.has(`setup-${id}`);
        part('draft').disabled = part('edit').disabled;
        part('tracking').disabled = part('edit').disabled;
        current.focus();
      }
    };
    if (!canSetUp && !record.refund) renderHousehold(panel, part('facts'), record, run, deskTime);
    if (canSetUp || editableRefund || record.billPlanEditable || (record.receiptPlan && record.status === 'open' && !record.publicNotice) || record.visitPlanEditable) {
      renderPracticeSetup(panel, record, receiptSources, run, (dirty, details) => {
        const key = `setup-${id}`;
        if (dirty) openEdits.add(key);
        else openEdits.delete(key);
        updateCheckpointButton();
        for (const button of [part('edit'), part('draft'), part('tracking'), ...panel.querySelectorAll('button')]) {
          if (!details.contains(button)) button.disabled = dirty;
        }
      });
    }
  }
  const trackingButton = part('tracking');
  trackingButton.hidden = record.status === 'verified' || record.status === 'resolved';
  const stopped = record.status === 'stopped';
  if (stopped) trackingButton.textContent = 'Resume tracking';
  trackingButton.addEventListener('click', async () => {
    part('error').textContent = '';
    const controls = [trackingButton, part('edit'), part('draft'), part('evidence')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const result = await request(`/api/errands/${id}/tracking`, {
        method: 'POST', body: { choice: stopped ? 'resume' : 'stop', revision: record.revision }
      });
      replaceCard(result);
    } catch (error) {
      part('error').textContent = error.message;
      controls.forEach(control => { control.disabled = false; });
      trackingButton.focus();
    }
  });

  const draftButton = part('draft');
  if (privateDesk) {
    const controls = [part('edit'), draftButton, trackingButton];
    renderPrivateUpdates(part('evidence'), record, controls, replaceCard);
    if (kind === 'refund') renderPrivateRefund(part('evidence'), record, request, replaceCard, updateTimeFormat);
    renderPrivateResolution(part('evidence'), record, controls, replaceCard);
    if (!trackingButton.hidden) {
      const hint = addText(trackingButton.parentElement, 'span', 'Stopping keeps this note and its history.');
      hint.id = `tracking-hint-${id}`;
      hint.className = 'hint';
      trackingButton.setAttribute('aria-describedby', hint.id);
    }
    renderPrivateDeletion(part('evidence'), id, request, () => {
      localDrafts.delete(id);
      localUpdates.delete(id);
      resolutionDrafts.delete(id);
      openEdits.delete(id);
      records = records.filter(record => record.id !== id);
      showErrands();
      if (records.length) privateWorkspace.focusResults('Errand deleted from this desk.');
      else {
        statusMessage.textContent = 'Errand deleted from this desk.';
        noteInput.focus();
      }
    });
  }
  if (record.queuedFollowup) draftButton.textContent = 'Review queued follow-up';
  else if (record.pendingFollowup) draftButton.textContent = 'Review pending follow-up';
  const readDraft = () => request(`/api/errands/${id}/draft`, { method: 'POST' });
  async function readCurrentErrand() {
    return (await request('/api/desk')).errands.find(item => item.id === id);
  }

  function restoreDraft() {
    const state = localDrafts.get(id);
    if (!state) return;
    const pending = Boolean(record.pendingFollowup);
    const queued = Boolean(record.queuedFollowup);
    const terms = queued ? record.queuedFollowup : pending ? state.pending : state.editable;
    if (!terms) return;

    const panel = document.createElement('div');
    panel.className = 'draft';
    if (terms.recipient) {
      const envelope = document.createElement('dl');
      envelope.className = 'facts';
      fact(envelope, 'Recipient', terms.recipient);
      fact(envelope, 'Subject', terms.subject);
      panel.append(envelope);
    }
    const title = queued ? 'Practice outbox entry' : pending ? 'Original pending follow-up' :
      privateDesk ? 'Local follow-up draft' : 'Unsaved practice draft';
    const label = addText(panel, 'label', title);
    const draft = document.createElement('textarea');
    draft.id = `draft-${id}`;
    draft.rows = 5;
    draft.value = terms.text;
    draft.readOnly = pending || queued;
    label.htmlFor = draft.id;
    if (!draft.readOnly) draft.addEventListener('input', () => { terms.text = draft.value; });
    panel.append(draft);
    const copyStatus = addText(panel, 'p', '');
    copyStatus.setAttribute('role', 'status');
    action(panel, 'Copy draft text', async () => {
      try {
        await navigator.clipboard.writeText(draft.value);
        copyStatus.textContent = 'Text copied to your clipboard.';
      } catch {
        draft.focus();
        draft.select();
        copyStatus.textContent = 'Text selected. Use your device’s Copy command.';
      }
    });
    part('extra').replaceChildren(panel);

    if (Number.isSafeInteger(terms.draftRevision) && !pending && !queued) {
      const draftPath = `/api/errands/${id}/local-draft`;
      renderPrivateDraftSave(panel, draft, state, readDraft, body => request(draftPath, { method: 'PUT', body }),
        body => request(draftPath, { method: 'DELETE', body }), [draftButton, part('edit'), trackingButton]);
      return draft;
    }

    addText(panel, 'p', queued ? 'The simulator recorded these words in its outbox. The entry stays in practice.' :
      pending ? 'The queue result is uncertain. Check the original outbox entry for these exact words.' :
      'Reloading discards these edits. Copy any words you want to keep.');
    const message = addText(panel, 'p', state.message);
    message.setAttribute('role', 'status');
    if (pending || (terms.recipient && record.status === 'open' && !queued)) {
      const submit = action(panel, pending ? 'Check practice outbox' : 'Queue this draft in practice outbox', async () => {
        const controls = [submit, draftButton, part('edit'), trackingButton, part('evidence')]
          .filter(control => !control.disabled);
        controls.forEach(control => { control.disabled = true; });
        draft.readOnly = true;
        message.textContent = pending ? 'Checking the original draft…' : 'Checking before queuing…';
        try {
          const result = await request(`/api/errands/${id}/queue-followup`, {
            method: 'POST', body: { revision: record.revision, recipient: terms.recipient, subject: terms.subject,
              text: draft.value, ...(pending ? { reconcileOnly: true } : {}) }
          });
          if (result.queuedFollowup) {
            state.pending = null;
            state.message = 'The practice outbox confirmed the entry.';
          } else if (result.followupReconciliation === 'not-queued') {
            state.editable ??= state.pending;
            state.pending = null;
            state.message = 'The practice outbox has no entry for this draft.';
          } else {
            state.message = result.status === 'verified'
              ? 'The matching credit arrived before queuing. The outbox stayed empty for this draft.' : 'Check refund sources before queuing again.';
          }
          replaceCard(result);
        } catch (error) {
          if (!pending) {
            try {
              const current = await readCurrentErrand();
              if (current?.pendingFollowup) {
                const original = await readDraft();
                if (original.pendingFollowup) state.pending = original;
              }
              if (current?.queuedFollowup || (current?.pendingFollowup && state.pending)) {
                state.message = '';
                replaceCard(current);
                return;
              }
            } catch {
              // Keep the editable copy while the desk cannot read the journal.
            }
          }
          state.message = error.message;
          message.textContent = state.message;
        } finally {
          controls.forEach(control => { control.disabled = false; });
          draft.readOnly = pending;
          restoreFocus(submit);
        }
      });
      submit.dataset.queue = '';
    }
    return draft;
  }
  restoreDraft();
  part('edit').addEventListener('click', () => {
    openEdits.add(id);
    updateCheckpointButton();
    part('edit').disabled = true;
    part('draft').disabled = true;
    trackingButton.disabled = true;
    part('evidence').disabled = true;
    part('error').textContent = '';
    const form = element('edit-template').content.firstElementChild.cloneNode(true);
    const editedGoal = form.querySelector('[data-edit-goal]');
    const editedDate = form.querySelector('[data-edit-date]');
    const editedCondition = form.querySelector('[data-edit-condition]');
    const correctedNote = form.querySelector('[data-correct-note]');
    editedGoal.id = `edit-goal-${id}`;
    editedDate.id = `edit-date-${id}`;
    form.querySelector('[data-goal-label]').htmlFor = editedGoal.id;
    form.querySelector('[data-date-label]').htmlFor = editedDate.id;
    if (privateDesk) {
      form.querySelector('[data-condition-field]').hidden = false;
      editedCondition.id = `edit-condition-${id}`;
      form.querySelector('[data-condition-label]').htmlFor = editedCondition.id;
      editedCondition.value = record.doneWhen ?? '';
      form.querySelector('[data-note-correction]').hidden = false;
      correctedNote.id = `correct-note-${id}`;
      form.querySelector('[data-correction-label]').htmlFor = correctedNote.id;
      correctedNote.value = record.note;
    }
    editedGoal.value = goal;
    editedDate.value = checkDate ?? '';
    const fields = form.querySelector('fieldset');
    const save = fields.querySelector('[type="submit"]');
    const changedDesk = 'The desk changed. Reopen the original desk at this address and try Save changes again.';
    let base = record;
    let conflict = null;

    function closeEdit(saved) {
      openEdits.delete(id);
      updateCheckpointButton();
      if (saved !== record) {
        replaceCard(saved);
        return;
      }
      form.remove();
      restoreDraft();
      part('error').textContent = '';
      part('edit').disabled = false;
      part('draft').disabled = false;
      trackingButton.disabled = false;
      part('evidence').disabled = false;
      part('edit').focus();
    }

    function compare(saved) {
      const details = document.createElement('details');
      details.className = 'source evidence';
      details.open = true;
      const summary = addText(details, 'summary', 'Compare errand details');
      const current = document.createElement('dl');
      current.className = 'facts';
      fact(current, 'Saved goal', saved.goal);
      fact(current, 'Saved check date', saved.checkDate ? dateLabel(saved.checkDate) : 'No check date');
      if (privateDesk) fact(current, 'Saved completion condition', saved.doneWhen ?? 'None');
      if (privateDesk && saved.note !== record.note) fact(current, 'Saved note', saved.note);
      details.append(current);
      const choices = document.createElement('div');
      choices.className = 'actions';
      action(choices, 'Use saved errand', () => closeEdit(saved));
      action(choices, 'Keep my edits', () => {
        base = saved;
        conflict = null;
        details.remove();
        part('error').textContent = '';
        save.disabled = false;
        editedGoal.focus();
      });
      details.append(choices);
      save.parentElement.before(details);
      conflict = saved;
      save.disabled = true;
      return summary;
    }

    form.querySelector('[data-cancel]').addEventListener('click', () => closeEdit(conflict ?? base));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (fields.disabled || conflict) return;
      part('error').textContent = '';
      if (privateDesk && !correctedNote.value.trim()) {
        correctedNote.closest('details').open = true;
        validate([[correctedNote, 'Enter the corrected note.']], part('error'));
        return;
      }
      if (!validate([[editedGoal, 'Enter a goal.'], [editedDate, 'Choose a valid check date.']], part('error'))) return;
      fields.disabled = true;
      try {
        const result = await request(`/api/errands/${id}`, {
          method: 'PUT',
          body: { goal: editedGoal.value, checkDate: editedDate.value, revision: base.revision,
            ...(privateDesk && editedCondition.value !== (record.doneWhen ?? '') && { doneWhen: editedCondition.value }),
            ...(privateDesk && correctedNote.value !== record.note && { note: correctedNote.value }) }
        });
        closeEdit(result);
      } catch (error) {
        part('error').textContent = privateDesk && error.code === 'desk-context-changed' ? changedDesk : error.message;
        let focus = editedGoal;
        if (privateDesk && error.code === 'errand-edit-conflict') {
          try {
            const saved = await readCurrentErrand();
            if (saved) {
              focus = compare(saved);
              part('error').textContent = 'Another tab saved newer errand details. Compare them with your edits.';
            }
          } catch (readError) {
            part('error').textContent = readError.code === 'desk-context-changed' ? changedDesk :
              'The errand changed. Try Save changes again to compare it with your edits.';
          }
        }
        fields.disabled = false;
        focus.focus();
      }
    });
    part('extra').replaceChildren(form);
    editedGoal.focus();
  });
  draftButton.addEventListener('click', async () => {
    const shown = part('extra').querySelector('.draft textarea');
    if (shown) {
      shown.focus();
      return;
    }
    part('error').textContent = '';
    draftButton.disabled = true;
    part('edit').disabled = true;
    trackingButton.disabled = true;
    try {
      const terms = record.queuedFollowup ?? await readDraft();
      const state = localDrafts.get(id) ?? { editable: null, pending: null, message: '' };
      if (terms.pendingFollowup) state.pending = terms;
      else if (!record.queuedFollowup && !state.editable) {
        state.editable = terms;
        state.savedText = terms.text;
      }
      localDrafts.set(id, state);
      if (Boolean(terms.pendingFollowup) !== Boolean(record.pendingFollowup)) {
        const current = await readCurrentErrand();
        if (current) replaceCard({ ...current, pendingFollowup: Boolean(current.pendingFollowup) });
      } else {
        restoreDraft()?.focus();
      }
    } catch (error) {
      part('error').textContent = error.message;
    } finally {
      draftButton.disabled = false;
      part('edit').disabled = false;
      trackingButton.disabled = false;
      restoreFocus(draftButton);
    }
  });
  return card;
}

function showErrands(changedId) {
  element('private-backup').hidden = !privateDesk;
  element('private-export').hidden = !privateDesk || records.length === 0;
  if (privateDesk) {
    const returning = records.length > 0;
    const main = element('main');
    const newErrand = intake.closest('section');
    const work = errands.closest('section');
    main.classList.toggle('returning', returning);
    if (returning && work.previousElementSibling === newErrand) newErrand.before(work);
    addErrand.hidden = !returning;
  }
  if (records.length) {
    const prior = new Map([...errands.querySelectorAll('article')].map(card => [card.id, card]));
    const ordered = orderChecks([...records], householdMode, deskTime);
    const cards = ordered.map(record => {
      const existing = prior.get(`errand-${record.id}`);
      const grants = Object.entries(record.refundAccess ?? record.grants ?? {});
      const accessState = [...grants, ['approval', record.approval]]
        .map(([operation, grant]) => `${operation}:${grantStateAt(grant, deskTime)}`).sort().join(' ');
      const reuse = record.id !== changedId && existing?.dataset.revision === String(record.revision) &&
        existing.dataset.day === deskDay && existing.dataset.pendingFollowup === String(Boolean(record.pendingFollowup)) &&
        existing.dataset.visitPlanEditable === String(Boolean(record.visitPlanEditable)) &&
        existing.dataset.billPlanEditable === String(Boolean(record.billPlanEditable)) && existing.dataset.accessState === accessState;
      return [record, reuse ? existing : renderErrand(record, accessState)];
    });
    if (!householdMode) {
      errands.replaceChildren(...cards.map(([, card]) => card));
      privateWorkspace.update(records, deskDay, privateDesk);
      return;
    }
    const open = cards.filter(([record]) => !['verified', 'stopped'].includes(record.status))
      .map(([, card]) => card);
    const verified = cards.filter(([record]) => record.status === 'verified').map(([, card]) => card);
    if (verified.length) {
      const history = document.createElement('section');
      history.className = 'verified-receipts';
      addText(history, 'h3', 'Verified outcomes');
      history.append(...verified);
      open.push(history);
    }
    const stopped = cards.filter(([record]) => record.status === 'stopped').map(([, card]) => card);
    if (stopped.length) {
      const history = document.createElement('section');
      history.className = 'verified-receipts';
      addText(history, 'h3', 'Stopped errands');
      history.append(...stopped);
      open.push(history);
    }
    errands.replaceChildren(...open);
    return;
  }
  const empty = document.createElement('p');
  empty.className = 'empty';
  empty.textContent = 'Saved errands will appear here.';
  errands.replaceChildren(empty);
  privateWorkspace.update(records, deskDay, privateDesk);
}

function showBrief({ today, now, timeZone, timeZoneRevision, errands: items, fixture, household, plannerMode, receiptSources: sources = [] }) {
  const mode = plannerMode ?? 'fixed-rule';
  pagePlannerMode ??= mode;
  if (mode !== pagePlannerMode) throw new Error('The planner changed. Reload the desk to review where your note will go.');
  showDeskDay(today, now);
  receiptSources = sources;
  element('practice').hidden = !fixture;
  const plannerLabel = element('planner-mode');
  plannerLabel.hidden = !household;
  plannerLabel.textContent = plannerLabels.get(plannerMode) ?? 'Fixed rules';
  element('note-hint').textContent = plannerMode === 'n8n'
    ? 'Use a synthetic note. Reviewing it sends the note to the configured n8n workflow.'
    : 'Use your own words. The note is saved on this computer.';
  checkpointButton.hidden = !household;
  addErrand.hidden = !household;
  householdMode = household;
  privateDesk = !fixture && !household;
  if (privateDesk) {
    applyPrivateZone({ timeZone, timeZoneRevision });
    startPrivateClock({ today, timeZoneRevision });
    element('date-hint').textContent = 'The errand appears as due when you open the desk.';
  }
  if (household) {
    element('main').classList.add('household');
    const newErrand = intake.closest('section');
    const work = errands.closest('section');
    if (work.previousElementSibling === newErrand) newErrand.before(work);
    openSourceChecks();
  }
  records = items;
  showErrands();
}

function privateCardEditing(id) {
  const update = localUpdates.get(id);
  const draft = localDrafts.get(id);
  return openEdits.has(id) || element(`errand-${id}`)?.querySelector('[data-credit-dirty]') || update?.text || update?.nextCheckDate ||
    (draft?.editable && draft.editable.text !== draft.savedText) || resolutionDrafts.has(id);
}

let refreshSequence = 0;
async function refreshPrivateDesk() {
  const sequence = ++refreshSequence;
  const before = new Map(records.map(record => [record.id, record.revision]));
  const brief = await request('/api/desk');
  if (sequence !== refreshSequence) return;
  let deferred = false;
  const saved = new Set(brief.errands.map(record => record.id));
  const local = new Map(records.map(record => [record.id, record]));
  const updated = brief.errands.filter(record => local.has(record.id) || !before.has(record.id)).map(record => {
    const current = local.get(record.id);
    if (!current || current.revision >= record.revision) return current ?? record;
    const editing = privateCardEditing(record.id);
    if (editing) deferred = true;
    return editing ? current : record;
  });
  const addedWhileReading = records.filter(record => {
    if (saved.has(record.id)) return false;
    if (before.get(record.id) !== record.revision) return true;
    if (privateCardEditing(record.id)) { deferred = true; return true; }
    return false;
  });
  const focus = document.activeElement;
  const olderClock = brief.timeZoneRevision < zoneRevision ||
    (brief.timeZoneRevision === zoneRevision && evidenceInstant(brief.now) < evidenceInstant(deskTime));
  const reading = olderClock ? { today: deskDay, now: deskTime, timeZone: deskTimeZone, timeZoneRevision: zoneRevision } : brief;
  if (reading.today !== deskDay || reading.timeZoneRevision !== zoneRevision) refreshPrivateDay(reading);
  const next = [...addedWhileReading, ...updated];
  if (next.length !== records.length || next.some((row, index) => row !== records[index])) {
    showBrief({ ...brief, ...reading, errands: next });
  } else {
    privateWorkspace.refreshSearch();
  }
  const status = element('private-refresh-status');
  if (deferred) status.textContent = 'A saved errand changed in another tab. Your open edit is still here.';
  status.hidden = element('private-refresh').hidden = !deferred;
  if (focus?.isConnected && document.activeElement === document.body) focus.focus({ preventScroll: true });
}
function showPrivateRefreshError(error) {
  const status = element('private-refresh-status');
  status.textContent = `The saved list could not refresh. ${error.message}`;
  status.hidden = element('private-refresh').hidden = false;
}
element('private-refresh').addEventListener('click', async event => {
  const button = event.currentTarget;
  try {
    await refreshPrivateDesk();
    if (button.hidden) element('errands-heading').focus();
  } catch (error) {
    showPrivateRefreshError(error);
  }
});

async function load(retry) {
  if (retry) retry.disabled = true;
  try {
    const brief = await request('/api/desk');
    showBrief(await privateZone.initialize(brief));
    intakeFields.disabled = false;
    if (retry) restoreFocus(noteInput);
  } catch {
    if (retry) {
      retry.disabled = false;
      restoreFocus(retry);
      return;
    }
    const message = document.createElement('p');
    message.textContent = 'Your saved errands could not load.';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Try again';
    button.addEventListener('click', () => load(button));
    errands.replaceChildren(message, button);
  }
}

async function checkErrands() {
  if (checking || openEdits.size) return;
  checking = true;
  updateCheckpointButton();
  const controls = [...errands.querySelectorAll('[data-edit], [data-draft], [data-tracking], [data-evidence], [data-queue]')]
    .filter(control => !control.disabled);
  for (const control of controls) control.disabled = true;
  const before = new Map(records.map(record => [record.id, record]));
  checkpointStatus.textContent = 'Checking your errands…';
  try {
    const result = await requestCheckpoint('/api/checkpoint');
    // A save or action already in flight can return before this checkpoint response.
    const newer = new Map(records.filter(record => before.get(record.id) !== record).map(record => [record.id, record]));
    result.errands = result.errands.map(record => {
      const local = newer.get(record.id);
      newer.delete(record.id);
      return local?.revision > record.revision ? local : record;
    });
    result.errands.unshift(...newer.values());
    const latestDay = evidenceInstant(result.now) < evidenceInstant(deskTime) ? { today: deskDay, now: deskTime } : {};
    showBrief({ ...result, ...latestDay });
    checkpointStatus.textContent = result.conflicts.length ? 'Some errands changed during the check. Check again to update them.' : 'Errands checked.';
  } catch (error) {
    checkpointStatus.textContent = error.message;
  } finally {
    checking = false;
    for (const control of controls) control.disabled = false;
    updateCheckpointButton();
    if (document.activeElement === document.body) checkpointButton.focus();
  }
}

checkpointButton.addEventListener('click', () => checkErrands());
addErrand.addEventListener('click', event => {
  event.preventDefault();
  (review.hidden ? noteInput : goalInput).focus();
});

function startCompanyFollowup({ name, domain }) {
  if (!householdMode || !review.hidden || intakeFields.disabled || noteInput.value) return false;
  noteInput.value = `Find where to ask about my practice bill from ${name}. Crustdata lists ${domain} as a public website lead.`;
  noteInput.focus();
  return true;
}

function showReview() {
  intake.hidden = true;
  review.hidden = false;
  goalInput.focus();
}

function updateTargetStatus() {
  const status = element('review-target-status');
  const message = goalInput.value.trim() === suggestedGoal
    ? 'Saving the errand gives no access. You can agree on a check and allow it separately.'
    : 'Goal changed. The suggested source and reference will be cleared. Choose them when you set up the check.';
  if (status.textContent !== message) status.textContent = message;
}
goalInput.addEventListener('input', () => {
  if (!element('review-target').hidden) updateTargetStatus();
});

intake.addEventListener('submit', async event => {
  event.preventDefault();
  if (intakeFields.disabled) return;
  errorMessage.textContent = '';
  statusMessage.textContent = '';
  if (!validate([[noteInput, 'Enter an errand.']], errorMessage)) return;
  const note = noteInput.value.trim();
  // Reopening the same private review keeps its fields and original save reference.
  if (!householdMode && note === reviewedNote) {
    showReview();
    return;
  }
  intakeFields.disabled = true;
  try {
    const { goal, checkDate, previewId, plannerStatus, practicePlan } = await request('/api/errands/preview', {
      method: 'POST', body: { note, plannerMode: pagePlannerMode }
    });
    reviewedNote = note;
    suggestedGoal = goal;
    reviewId = previewId;
    const origin = element('review-origin');
    const plannerLabel = plannerLabels.get(pagePlannerMode);
    origin.hidden = !plannerLabel;
    if (plannerLabel) origin.textContent = plannerStatus === 'fallback'
      ? `No usable suggestion from ${plannerLabel}. This draft uses local rules.`
      : `Suggestion from ${plannerLabel}.`;
    saveRequestId = crypto.randomUUID();
    element('review-note').textContent = note;
    goalInput.value = goal;
    checkInput.value = checkDate ?? '';
    conditionInput.value = '';
    element('private-condition').hidden = !privateDesk;
    const dateSuggestion = element('private-date-suggestion');
    dateSuggestion.hidden = !privateDesk;
    if (privateDesk) dateSuggestion.textContent = checkDate
      ? `Your note suggests ${dateLabel(checkDate)}. You can change or clear the date.`
      : 'Choose a check date or save without one.';
    const target = element('review-target');
    target.hidden = !householdMode || !(practicePlan?.issuer || practicePlan?.subject);
    if (!target.hidden) {
      const source = receiptSources.find(entry => entry.issuer === practicePlan.issuer);
      element('review-issuer').textContent = source
        ? `${source.label} (${source.issuer})` : practicePlan.issuer || 'Choose during setup';
      element('review-reference').textContent = practicePlan.subject || 'Choose during setup';
      updateTargetStatus();
    }
    showReview();
  } catch (error) {
    errorMessage.textContent = error.message;
  } finally {
    intakeFields.disabled = false;
    restoreFocus(event.submitter);
  }
});

element('back').addEventListener('click', () => {
  errorMessage.textContent = '';
  review.hidden = true;
  intake.hidden = false;
  noteInput.focus();
});

review.addEventListener('submit', async event => {
  event.preventDefault();
  errorMessage.textContent = '';
  if (!validate([[goalInput, 'Enter a goal.'], [checkInput, 'Choose a valid check date.']], errorMessage)) return;
  const fields = element('review-fields');
  fields.disabled = true;
  try {
    const record = await request('/api/errands', {
      method: 'POST',
      body: { note: reviewedNote, goal: goalInput.value, checkDate: checkInput.value, requestId: saveRequestId,
        previewId: reviewId, plannerMode: pagePlannerMode, ...(privateDesk && { doneWhen: conditionInput.value }) }
    });
    records = [record, ...records.filter(item => item.id !== record.id)];
    showErrands();
    review.hidden = true;
    intake.reset();
    reviewedNote = undefined;
    intake.hidden = false;
    statusMessage.textContent = 'Errand saved.';
    const card = element(`errand-${record.id}`);
    privateWorkspace.reveal(card);
    card.querySelector('h3').focus();
  } catch (error) {
    errorMessage.textContent = error.message;
  } finally {
    fields.disabled = false;
    restoreFocus(event.submitter);
  }
});

await load();

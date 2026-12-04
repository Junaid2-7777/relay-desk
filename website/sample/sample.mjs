const byId = id => document.getElementById(id);
const storageKey = 'relay-desk.fictional-note.v1';
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' });
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

function formatDay(day) {
  return dateFormat.format(new Date(day + 'T00:00:00Z'));
}

function emptySample() {
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')].join('-');
  return { today, errand: null };
}

function isDay(value) {
  if (typeof value !== 'string' || !dayPattern.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(value + 'T');
}

function restoreSample() {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return emptySample();
    const saved = JSON.parse(raw);
    if (!isDay(saved?.today)) return emptySample();
    const entry = saved.errand;
    if (entry === null || (typeof entry?.note === 'string' && typeof entry.goal === 'string' &&
      (entry.date === '' || isDay(entry.date)) && Array.isArray(entry.updates) &&
      entry.updates.every(update => isDay(update?.day) && typeof update.text === 'string'))) {
      return saved;
    }
  } catch {
    byId('storage-warning').hidden = false;
  }
  return emptySample();
}

let sample = restoreSample();

function persistSample() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(sample));
  } catch {
    byId('storage-warning').hidden = false;
  }
}

function statusText() {
  if (!sample.errand.date || sample.errand.date > sample.today) return 'Open';
  return sample.errand.date === sample.today ? 'Open · Due today' : 'Open · Overdue';
}

function showDay() {
  byId('today').textContent = formatDay(sample.today);
  byId('advance').disabled = sample.today === '9999-12-31';
  if (sample.errand) byId('status').textContent = statusText();
}

function showErrand() {
  const entry = sample.errand;
  byId('editor').hidden = Boolean(entry);
  byId('errand').hidden = !entry;
  showDay();
  byId('saved-note').textContent = entry?.note ?? '';
  byId('saved-goal').textContent = entry?.goal || 'Still to decide';
  byId('saved-date').textContent = entry?.date ? formatDay(entry.date) : 'No date chosen';
  byId('updates').replaceChildren(...(entry?.updates ?? []).map(update => {
    const item = document.createElement('li');
    item.textContent = formatDay(update.day) + ' · You recorded “' + update.text + '”';
    return item;
  }));
}

function showEditor() {
  const entry = sample.errand;
  byId('editor').hidden = false;
  byId('errand').hidden = true;
  byId('note').value = entry?.note ?? '';
  byId('goal').value = entry?.goal ?? '';
  byId('check-date').value = entry?.date ?? '';
  byId('note').setCustomValidity('');
  byId('cancel-edit').hidden = !entry;
  byId('note').focus();
}

function readRequired(id) {
  const field = byId(id);
  const text = field.value.trim();
  if (!text) {
    field.setCustomValidity('Enter a few words before saving.');
    field.reportValidity();
  }
  return text;
}

for (const id of ['note', 'update']) {
  byId(id).addEventListener('input', event => event.target.setCustomValidity(''));
}

byId('editor').addEventListener('submit', event => {
  event.preventDefault();
  const note = readRequired('note');
  if (!note) return;
  sample.errand = { note, goal: byId('goal').value.trim(), date: byId('check-date').value,
    updates: sample.errand?.updates ?? [] };
  persistSample();
  showErrand();
  byId('saved-title').focus();
});

byId('edit').addEventListener('click', showEditor);
byId('cancel-edit').addEventListener('click', () => {
  showErrand();
  byId('edit').focus();
});
byId('advance').addEventListener('click', () => {
  const next = new Date(sample.today + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  sample.today = next.toISOString().slice(0, 10);
  persistSample();
  showDay();
  byId('announcement').textContent = 'Sample day advanced to ' + formatDay(sample.today) +
    (sample.errand ? '. ' + statusText() + '.' : '.');
});

byId('update-form').addEventListener('submit', event => {
  event.preventDefault();
  const text = readRequired('update');
  if (!text) return;
  sample.errand.updates.push({ day: sample.today, text });
  persistSample();
  byId('update-form').reset();
  showErrand();
  byId('announcement').textContent = 'Progress saved. Your errand is still open.';
});

byId('discard').addEventListener('click', () => byId('discard-dialog').showModal());
byId('keep').addEventListener('click', () => byId('discard-dialog').close());
byId('confirm-discard').addEventListener('click', () => {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    byId('storage-warning').hidden = false;
  }
  sample = emptySample();
  byId('discard-dialog').close();
  byId('editor').reset();
  byId('update-form').reset();
  byId('note').setCustomValidity('');
  byId('update').setCustomValidity('');
  byId('cancel-edit').hidden = true;
  showErrand();
  byId('note').focus();
  byId('announcement').textContent = 'Sample discarded.';
});

showErrand();
byId('sample').hidden = false;

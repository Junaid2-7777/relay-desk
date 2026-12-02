import { addText, fact } from './household.mjs';
import { bindCompanyLookup } from './company-lookup.mjs';

const dates = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const timestamps = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
const date = value => dates.format(new Date(value));
const time = value => `${timestamps.format(new Date(value))} IST`;

function renderNoticeStage(item, label, evidence, url) {
  const stage = document.createElement('div');
  stage.className = 'notice-stage';
  addText(stage, 'h3', label);
  if (evidence?.status === 'found') {
    const deadline = addText(stage, 'time', date(evidence.deadline));
    deadline.className = 'notice-deadline';
    deadline.dateTime = evidence.deadline;
    const quote = addText(stage, 'blockquote', evidence.quote);
    quote.cite = url;
  } else {
    addText(stage, 'p', 'This date needs a manual check in the Ministry notice.');
  }
  item.append(stage);
}

function createEdition(edition, newest, recheck) {
  const item = document.createElement('li');
  const label = addText(item, 'p', newest ? 'Newer edition' : 'Earlier edition');
  label.className = 'notice-edition-label';
  const released = addText(item, 'time', `Published ${date(edition.publishedOn)}`);
  released.dateTime = edition.publishedOn;
  const content = document.createElement('div');
  content.className = 'notice-result';
  item.append(content);
  const controls = document.createElement('div');
  controls.className = 'notice-edition-actions';
  item.append(controls);
  const source = addText(controls, 'a', 'Open Ministry notice');
  source.setAttribute('aria-label', `Open Ministry notice from ${date(edition.publishedOn)}`);
  source.href = edition.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const retry = addText(controls, 'button', 'Check this edition');
  retry.type = 'button';
  retry.addEventListener('click', recheck);
  return { item, content, retry };
}

function renderEdition({ edition, latest, confirmed, pending, content, retry }) {
  content.replaceChildren();
  if (pending) addText(content, 'p', latest ? 'Checking again. Showing saved evidence below.' : 'Checking this notice…');
  if (latest?.status === 'unavailable') {
    addText(content, 'p', 'Latest notice check unavailable.');
  } else if (latest?.status === 'changed') {
    addText(content, 'p', 'This evidence changed in another check.');
  } else if (latest) {
    renderNoticeStage(content, 'Institute verification (L1)', latest.institute, edition.url);
    renderNoticeStage(content, 'District verification (L2)', latest, edition.url);
  } else if (!pending) {
    addText(content, 'p', 'This edition has yet to be checked.');
  }
  if (latest?.checkedAt) {
    const label = latest.status === 'unavailable' ? 'Last attempt' : 'Checked';
    const checked = addText(content, 'time', `${label} ${time(latest.checkedAt)}`);
    checked.dateTime = latest.checkedAt;
  }
  if (confirmed && latest?.status !== 'found') {
    const history = document.createElement('details');
    history.className = 'notice-history';
    addText(history, 'summary', `Last confirmed district deadline · ${date(confirmed.deadline)}`);
    const checked = addText(history, 'time', `Checked ${time(confirmed.checkedAt)}`);
    checked.dateTime = confirmed.checkedAt;
    addText(history, 'blockquote', confirmed.quote).cite = edition.url;
    content.append(history);
  }
  const action = latest?.status === 'unavailable' || latest?.status === 'changed' ? 'Retry this edition'
    : latest ? 'Recheck this edition' : 'Check this edition';
  retry.textContent = action;
  retry.setAttribute('aria-label', `${action} from ${date(edition.publishedOn)}`);
}

export function showPublicNotice(after, notice) {
  const details = document.createElement('details');
  details.className = 'source evidence';
  addText(details, 'summary', 'Ministry notice on your follow-up');
  addText(details, 'p', `Published ${date(notice.publishedOn)} · ${notice.mode === 'olostep' ? 'Olostep live check' : 'Archived replay'} · ${time(notice.checkedAt)}`);
  const quote = addText(details, 'blockquote', notice.quote);
  quote.cite = notice.url;
  const source = addText(details, 'a', 'Open Ministry notice');
  source.href = notice.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  after.after(details);
}

function bindPublicNotices(request, showFollowup, notices) {
  const element = id => document.getElementById(id);
  const compare = element('compare-notices');
  const status = element('notice-status');
  const districtChange = element('notice-change');
  const instituteChange = element('notice-institute-change');
  const sharedDate = element('notice-shared-date');
  const editions = element('notice-editions');
  const openFollowup = element('open-scholarship-followup');
  const followup = element('scholarship-followup');
  const fields = followup.querySelector('fieldset');
  const save = followup.querySelector('button[type=submit]');
  const saveStatus = element('scholarship-save-status');
  const saveEvidence = element('scholarship-evidence');
  const reference = element('scholarship-reference');
  const checkDate = element('scholarship-date');
  const saved = new Map(notices.checks.map(check => [check.sourceId, check]));
  const confirmed = new Map(notices.lastConfirmed.map(check => [check.sourceId, check]));
  const registered = [...notices.sources].sort((a, b) => a.publishedOn.localeCompare(b.publishedOn));
  const states = registered.map((edition, index) => {
    const state = { edition, latest: saved.get(edition.id), confirmed: confirmed.get(edition.id), pending: false };
    Object.assign(state, createEdition(edition, index === registered.length - 1, () => runChecks([state])));
    renderEdition(state);
    editions.append(state.item);
    return state;
  });
  const [earlier, newer] = states;
  let contextError;
  let saving = false;
  let savedComparison = Boolean(saved.size);
  let saveAttempt;

  function currentDistrict() {
    return !contextError && !newer.pending && newer.latest?.status === 'found' ? newer.latest : undefined;
  }

  function stageChange(label, before, after) {
    return before.deadline === after.deadline ? `${label} remains due ${date(after.deadline)}.`
      : `${label} moved from ${date(before.deadline)} to ${date(after.deadline)}.`;
  }

  function updateComparison() {
    const pending = states.filter(state => state.pending);
    const oldEvidence = earlier.pending ? undefined : earlier.latest;
    const newEvidence = newer.pending ? undefined : newer.latest;
    const current = currentDistrict();
    const districtsCompared = Boolean(current && oldEvidence?.status === 'found');
    const institutesCompared = !contextError && oldEvidence?.institute?.status === 'found' && newEvidence?.institute?.status === 'found';
    const controlsUnavailable = Boolean(pending.length || saving || contextError);
    compare.ariaDisabled = String(controlsUnavailable);
    for (const state of states) state.retry.ariaDisabled = String(controlsUnavailable);

    districtChange.hidden = !current;
    if (current) districtChange.textContent = districtsCompared
      ? stageChange('District verification', oldEvidence, current)
      : `The newer edition gives ${date(current.deadline)} for district verification.`;
    instituteChange.hidden = !institutesCompared;
    if (institutesCompared) instituteChange.textContent = stageChange('Institute verification', oldEvidence.institute, newEvidence.institute);
    const shared = districtsCompared && institutesCompared && oldEvidence.deadline === newEvidence.institute.deadline;
    sharedDate.hidden = !shared;
    if (shared) sharedDate.textContent = `${date(oldEvidence.deadline)} was the district deadline in the first notice and the institute deadline in the second.`;

    if (contextError) status.textContent = contextError;
    else if (pending.length === states.length) status.textContent = 'Checking both Ministry notices…';
    else if (pending.length) status.textContent = `Checking the Ministry notice from ${date(pending[0].edition.publishedOn)}…`;
    else if (districtsCompared) status.textContent = savedComparison ? 'Showing the last saved comparison.' : 'Both releases checked.';
    else if (current) status.textContent = 'The newer district deadline is confirmed. Check the earlier edition to compare dates.';
    else if (newer.latest?.status === 'needs-review') status.textContent = 'The newer district date needs a manual check in the Ministry notice.';
    else if (newer.latest?.status === 'unavailable' || newer.latest?.status === 'changed') {
      status.textContent = 'Check the newer edition again before saving a scholarship follow-up.';
    } else status.textContent = '';

    const hasDraft = Boolean(reference.value || checkDate.value);
    const wasVisible = !followup.hidden;
    followup.hidden = !current && !hasDraft && !(wasVisible && newer.pending);
    openFollowup.hidden = !current;
    save.ariaDisabled = String(!current || saving);
    saveEvidence.textContent = current ? `Ministry district deadline on this follow-up · ${date(current.deadline)}`
      : contextError ? 'Your entries are still here. Copy them before reloading the desk.'
      : 'Your entries are still here. Check the newer edition before saving.';
  }

  async function runChecks(targets) {
    if (compare.ariaDisabled === 'true') return;
    if (targets.includes(newer) && newer.latest?.status === 'changed') saveStatus.textContent = '';
    savedComparison = false;
    for (const state of targets) {
      state.pending = true;
      renderEdition(state);
    }
    updateComparison();
    await Promise.all(targets.map(async state => {
      try {
        const latest = await request('/api/practice/public-notice', {
          method: 'POST', body: { sourceId: state.edition.id, mode: notices.mode }
        });
        state.latest = latest;
        if (latest.status === 'found') state.confirmed = latest;
      } catch (error) {
        if (error.code === 'desk-context-changed' || error.code === 'notice-mode-changed') contextError = error.message;
        else state.latest = { status: 'unavailable' };
      } finally {
        state.pending = false;
        renderEdition(state);
        updateComparison();
      }
    }));
  }

  followup.addEventListener('submit', async event => {
    event.preventDefault();
    const evidence = currentDistrict();
    if (saving || !evidence) return;
    const body = { noticeId: evidence.id, subject: reference.value.trim(), checkDate: checkDate.value };
    const intent = JSON.stringify(body);
    if (saveAttempt?.intent !== intent) saveAttempt = { intent, id: crypto.randomUUID() };
    const savedFromForm = followup.contains(document.activeElement);
    let recoveryControl;
    saving = true;
    fields.disabled = true;
    updateComparison();
    saveStatus.textContent = 'Saving your next check…';
    try {
      const record = await request('/api/practice/scholarship-followup', {
        method: 'POST', body: { ...body, requestId: saveAttempt.id }
      });
      followup.reset();
      saveAttempt = undefined;
      saveStatus.textContent = 'Saved an open errand for your application.';
      showFollowup(record);
    } catch (error) {
      if (error.code === 'notice-evidence-changed') {
        newer.latest = { status: 'changed' };
        renderEdition(newer);
        saveStatus.textContent = 'The saved notice changed. Your entries are still here. Retry the newer edition to review it.';
        recoveryControl = newer.retry;
      } else {
        if (error.code === 'desk-context-changed') contextError = error.message;
        saveStatus.textContent = error.message;
        recoveryControl = save;
      }
    } finally {
      saving = false;
      fields.disabled = false;
      updateComparison();
      if (savedFromForm && document.activeElement === document.body) recoveryControl?.focus();
    }
  });

  compare.addEventListener('click', () => runChecks(states));
  openFollowup.addEventListener('click', event => {
    event.preventDefault();
    reference.focus();
  });
  element('notice-scope').textContent = notices.mode === 'olostep'
    ? 'Live via Olostep. Relay sends only the registered public notice addresses.'
    : 'Offline replay of two archived Ministry editions.';
  editions.hidden = false;
  compare.disabled = false;
  updateComparison();
}

export function bindSourceChecks(request, showFollowup, startCompanyFollowup) {
  const element = id => document.getElementById(id);
  const panel = element('source-desk');
  const jump = element('show-sources');
  const checkSite = element('check-site');
  const retrySetup = element('retry-source-setup');
  const noticeStatus = element('notice-status');
  const siteStatus = element('site-status');
  const siteFacts = element('site-facts');
  let started = false;

  function showEquipmentCheck(check, { saved = false } = {}) {
    siteStatus.textContent = saved ? `Saved check. ${check.detail}` : check.detail;
    siteFacts.replaceChildren();
    fact(siteFacts, 'Latest check', time(check.checkedAt));
    if (check.lastSuccessfulAt) fact(siteFacts, 'Last successful read', time(check.lastSuccessfulAt));
    if (check.observedAt && check.observedAt !== check.lastConnectionEvent?.observedAt) {
      fact(siteFacts, 'Provider event in latest read', time(check.observedAt));
    }
    if (check.lastConnectionEvent) {
      const { status, observedAt } = check.lastConnectionEvent;
      fact(siteFacts, 'Last reported connection change', `${status === 'ready' ? 'Connected' : 'Disconnected'} · ${time(observedAt)}`);
    }
    siteFacts.hidden = false;
  }

  async function openSourceChecks() {
    if (started) return;
    started = true;
    panel.hidden = false;
    jump.hidden = false;
    noticeStatus.textContent = 'Loading source checks…';
    retrySetup.ariaDisabled = 'true';
    let sources;
    try {
      sources = await request('/api/practice/sources');
    } catch (error) {
      noticeStatus.textContent = error.message;
      if (error.code !== 'desk-context-changed') {
        started = false;
        retrySetup.hidden = false;
        retrySetup.ariaDisabled = 'false';
      }
      return;
    }
    const { notices, siteReadiness, companyLookup } = sources;
    const retryHadFocus = document.activeElement === retrySetup;
    retrySetup.hidden = true;
    bindPublicNotices(request, showFollowup, notices);
    if (retryHadFocus) element('compare-notices').focus();
    bindCompanyLookup(request, companyLookup, startCompanyFollowup);
    element('site-scope').textContent = siteReadiness.mode === 'live'
      ? 'Live via Cyberwave. The visit still requires provider and calendar confirmation.'
      : siteReadiness.mode === 'replay'
        ? 'Cyberwave replay uses a synthetic connection event. The visit still requires provider and calendar confirmation.'
        : 'Finish configuring the Cyberwave practice twin to check its connection.';
    checkSite.disabled = siteReadiness.mode === 'unconfigured';
    if (siteReadiness.latest) {
      const { latest, lastSuccessfulAt, lastConnectionEvent } = siteReadiness;
      showEquipmentCheck({ ...latest, lastSuccessfulAt, lastConnectionEvent }, { saved: true });
    }
    checkSite.addEventListener('click', async () => {
      checkSite.disabled = true;
      siteStatus.textContent = 'Checking the practice site…';
      try {
        const result = await request('/api/errands/demo-visit/equipment-connection', { method: 'POST', body: {} });
        showEquipmentCheck(result);
      } catch (error) {
        siteStatus.textContent = error.message;
      } finally {
        checkSite.disabled = false;
      }
    });
  }

  retrySetup.addEventListener('click', openSourceChecks);
  jump.addEventListener('click', () => element('public-notices-heading').focus());
  return openSourceChecks;
}

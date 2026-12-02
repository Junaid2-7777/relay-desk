import { addText, fact } from './household.mjs';

const dates = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const timestamps = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
const date = value => dates.format(new Date(value));
const time = value => `${timestamps.format(new Date(value))} IST`;

function renderEdition(edition, result) {
  const item = document.createElement('li');
  const released = addText(item, 'time', `Published ${date(edition.publishedOn)}`);
  released.dateTime = edition.publishedOn;
  const evidence = result.status === 'fulfilled' ? result.value : null;
  if (evidence?.status === 'found') {
    const deadline = addText(item, 'time', date(evidence.deadline));
    deadline.className = 'notice-deadline';
    deadline.dateTime = evidence.deadline;
    const quote = addText(item, 'blockquote', evidence.quote);
    quote.cite = edition.url;
  } else {
    addText(item, 'p', evidence ? 'This release needs a manual deadline check.' : 'This release could not be retrieved.');
  }
  if (evidence?.checkedAt) {
    const checked = addText(item, 'time', `Checked ${time(evidence.checkedAt)}`);
    checked.dateTime = evidence.checkedAt;
  }
  const source = addText(item, 'a', 'Open Ministry notice');
  source.setAttribute('aria-label', `Open Ministry notice from ${date(edition.publishedOn)}`);
  source.href = edition.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  return item;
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

export function bindSourceChecks(request, showFollowup) {
  const element = id => document.getElementById(id);
  const panel = element('source-desk');
  const jump = element('show-sources');
  const compare = element('compare-notices');
  const checkSite = element('check-site');
  const noticeStatus = element('notice-status');
  const noticeChange = element('notice-change');
  const editions = element('notice-editions');
  const siteStatus = element('site-status');
  const siteFacts = element('site-facts');
  const followup = element('scholarship-followup');
  const saveStatus = element('scholarship-save-status');
  let started = false;
  let newerNotice;
  let saveAttempt;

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
  jump.addEventListener('click', () => element('public-notices-heading').focus());
  followup.addEventListener('submit', async event => {
    event.preventDefault();
    if (!newerNotice) return;
    const body = { noticeId: newerNotice.id, subject: element('scholarship-reference').value.trim(),
      checkDate: element('scholarship-date').value };
    const intent = JSON.stringify(body);
    if (saveAttempt?.intent !== intent) saveAttempt = { intent, id: crypto.randomUUID() };
    const options = followup.querySelector('fieldset');
    options.disabled = true;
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
      saveStatus.textContent = error.message;
    } finally {
      options.disabled = false;
    }
  });

  function showComparison(sources, results, reloaded = false) {
    editions.replaceChildren(...sources.map((edition, i) => renderEdition(edition, results[i])));
    editions.hidden = false;
    const found = results.flatMap(result => result.status === 'fulfilled' && result.value.status === 'found' ? [result.value] : []);
    newerNotice = found.length === sources.length ? found.at(-1) : undefined;
    followup.hidden = !newerNotice;
    noticeChange.hidden = !newerNotice;
    if (newerNotice) {
      const earlier = found[0];
      noticeChange.textContent = earlier.deadline === newerNotice.deadline
        ? `District verification remains due ${date(earlier.deadline)}.`
        : `District verification moved from ${date(earlier.deadline)} to ${date(newerNotice.deadline)}.`;
      noticeStatus.textContent = reloaded ? 'Showing the last saved comparison.' : 'Both releases checked.';
    } else {
      noticeStatus.textContent = 'The deadline change could not be confirmed. Open the Ministry notices or try again.';
    }
  }

  return function openSourceChecks() {
    if (started) return;
    started = true;
    panel.hidden = false;
    jump.hidden = false;
    request('/api/practice/sources').then(({ notices, siteReadiness }) => {
      element('notice-scope').textContent = notices.mode === 'olostep'
        ? 'Live via Olostep. Relay sends only the two public notice addresses.'
        : 'Offline replay of two archived Ministry editions.';
      element('site-scope').textContent = siteReadiness.mode === 'live'
        ? 'Live via Cyberwave. The visit still requires provider and calendar confirmation.'
        : siteReadiness.mode === 'replay'
          ? 'Cyberwave replay uses a synthetic connection event. The visit still requires provider and calendar confirmation.'
          : 'Finish configuring the Cyberwave practice twin to check its connection.';
      compare.disabled = false;
      checkSite.disabled = siteReadiness.mode === 'unconfigured';
      if (siteReadiness.latest) {
        const { latest, lastSuccessfulAt, lastConnectionEvent } = siteReadiness;
        showEquipmentCheck({ ...latest, lastSuccessfulAt, lastConnectionEvent }, { saved: true });
      }
      if (notices.checks?.length) {
        const saved = new Map(notices.checks.map(result => [result.sourceId, result]));
        showComparison(notices.sources, notices.sources.map(edition => saved.has(edition.id)
          ? { status: 'fulfilled', value: saved.get(edition.id) } : { status: 'rejected' }), true);
      }

      compare.addEventListener('click', async () => {
        compare.disabled = true;
        followup.hidden = true;
        newerNotice = undefined;
        noticeChange.hidden = true;
        editions.hidden = true;
        noticeStatus.textContent = 'Checking both Ministry notices…';
        try {
          const results = await Promise.allSettled(notices.sources.map(({ id: sourceId }) =>
            request('/api/practice/public-notice', { method: 'POST', body: { sourceId } })));
          const changed = results.find(result => result.status === 'rejected' && result.reason.code === 'desk-context-changed');
          if (changed) {
            noticeStatus.textContent = changed.reason.message;
            return;
          }
          showComparison(notices.sources, results);
        } catch {
          noticeStatus.textContent = 'The comparison could not be displayed. Try again.';
        } finally {
          compare.disabled = false;
        }
      });

      checkSite.addEventListener('click', async () => {
        checkSite.disabled = true;
        siteFacts.hidden = true;
        siteStatus.textContent = 'Checking the practice site…';
        try {
          const result = await request('/api/errands/demo-visit/equipment-connection', { method: 'POST', body: {} });
          siteStatus.textContent = result.detail;
          siteFacts.replaceChildren();
          if (result.observedAt) fact(siteFacts, 'Connection event', time(result.observedAt));
          fact(siteFacts, 'Checked', time(result.checkedAt));
          siteFacts.hidden = false;
        } catch (error) {
          siteStatus.textContent = error.message;
        } finally {
          checkSite.disabled = false;
        }
      });
    }).catch(error => { noticeStatus.textContent = error.message; });
  };
}

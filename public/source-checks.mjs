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

export function bindSourceChecks(request) {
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
  let started = false;

  jump.addEventListener('click', () => element('public-notices-heading').focus());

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

      compare.addEventListener('click', async () => {
        compare.disabled = true;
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
          editions.replaceChildren(...notices.sources.map((edition, i) => renderEdition(edition, results[i])));
          editions.hidden = false;
          const deadlines = results.flatMap(result => result.status === 'fulfilled' && result.value.status === 'found'
            ? [result.value.deadline] : []);
          if (deadlines.length === 2) {
            noticeChange.textContent = deadlines[0] === deadlines[1]
              ? `District verification remains due ${date(deadlines[0])}.`
              : `District verification moved from ${date(deadlines[0])} to ${date(deadlines[1])}.`;
            noticeChange.hidden = false;
            noticeStatus.textContent = 'Both releases checked.';
          } else {
            noticeStatus.textContent = 'The deadline change could not be confirmed. Open the Ministry notices or try again.';
          }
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

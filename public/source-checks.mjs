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
    addText(stage, 'p', 'Check this stage in the Ministry notice.');
  }
  item.append(stage);
}

function renderEdition(edition, evidence) {
  const item = document.createElement('li');
  const released = addText(item, 'time', `Published ${date(edition.publishedOn)}`);
  released.dateTime = edition.publishedOn;
  if (evidence?.status === 'unavailable') {
    addText(item, 'p', 'Latest notice check unavailable.');
  } else if (evidence) {
    renderNoticeStage(item, 'Institute verification (L1)', evidence.institute, edition.url);
    renderNoticeStage(item, 'District verification (L2)', evidence, edition.url);
  } else {
    addText(item, 'p', 'Check this Ministry notice.');
  }
  if (evidence?.checkedAt) {
    const label = evidence.status === 'unavailable' ? 'Last attempt' : 'Checked';
    const checked = addText(item, 'time', `${label} ${time(evidence.checkedAt)}`);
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

export function bindSourceChecks(request, showFollowup, startCompanyFollowup) {
  const element = id => document.getElementById(id);
  const panel = element('source-desk');
  const jump = element('show-sources');
  const compare = element('compare-notices');
  const checkSite = element('check-site');
  const noticeStatus = element('notice-status');
  const noticeChange = element('notice-change');
  const instituteChange = element('notice-institute-change');
  const sharedDate = element('notice-shared-date');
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
    const checks = results.map(result => result.status === 'fulfilled' ? result.value :
      result.reason ? { status: 'unavailable' } : undefined);
    editions.replaceChildren(...sources.map((edition, i) => renderEdition(edition, checks[i])));
    editions.hidden = false;
    const [earlier, later] = checks;
    const instituteConfirmed = earlier?.institute?.status === 'found' && later?.institute?.status === 'found';
    newerNotice = earlier?.status === 'found' && later?.status === 'found' ? later : undefined;
    followup.hidden = !newerNotice;
    instituteChange.hidden = !instituteConfirmed;
    noticeChange.hidden = !newerNotice;
    sharedDate.hidden = true;
    if (instituteConfirmed) {
      const oldDate = earlier.institute.deadline;
      const newDate = later.institute.deadline;
      instituteChange.textContent = oldDate === newDate
        ? `Institute verification remains due ${date(newDate)}.`
        : `Institute verification moved from ${date(oldDate)} to ${date(newDate)}.`;
    }
    if (newerNotice) {
      noticeChange.textContent = earlier.deadline === newerNotice.deadline
        ? `District verification remains due ${date(earlier.deadline)}.`
        : `District verification moved from ${date(earlier.deadline)} to ${date(newerNotice.deadline)}.`;
      if (instituteConfirmed && earlier.deadline === later.institute.deadline) {
        sharedDate.textContent = `${date(earlier.deadline)} was the district deadline in the first notice and the institute deadline in the second.`;
        sharedDate.hidden = false;
      }
      noticeStatus.textContent = reloaded ? 'Showing the last saved comparison.' : 'Both releases checked.';
    } else if (checks.some(check => check?.status === 'unavailable')) {
      noticeStatus.textContent = 'A Ministry notice check is unavailable. Try again or open the original notice.';
    } else {
      noticeStatus.textContent = 'The district dates need a manual check. Open the Ministry notices or try again.';
    }
  }

  return function openSourceChecks() {
    if (started) return;
    started = true;
    panel.hidden = false;
    jump.hidden = false;
    request('/api/practice/sources').then(({ notices, siteReadiness, companyLookup }) => {
      bindCompanyLookup(request, companyLookup, startCompanyFollowup);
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
        instituteChange.hidden = true;
        noticeChange.hidden = true;
        sharedDate.hidden = true;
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
    }).catch(error => { noticeStatus.textContent = error.message; });
  };
}

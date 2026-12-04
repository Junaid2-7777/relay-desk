const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const checked = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
const date = value => day.format(new Date(value));
const checkTime = value => `${checked.format(new Date(value))} IST`;
const money = (minor, currency) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(minor / 100);

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function facts(rows) {
  const list = element('dl', undefined, 'facts');
  for (const [label, value] of rows) {
    const row = element('div');
    row.append(element('dt', label), element('dd', value));
    list.append(row);
  }
  return list;
}

function comparison(notices) {
  const list = element('div', undefined, 'notices');
  for (const notice of notices) {
    const publication = element('article', undefined, 'notice');
    publication.append(element('h3', date(notice.publishedOn)), facts([
      ['Institute deadline', date(notice.institute.deadline)],
      ['District deadline', date(notice.district.deadline)]
    ]));
    const primary = element('a', `Ministry notice from ${date(notice.publishedOn)}`);
    primary.href = notice.url;
    primary.referrerPolicy = 'no-referrer';
    const excerpts = element('details');
    excerpts.append(element('summary', `Show passages from ${date(notice.publishedOn)}`),
      element('blockquote', notice.institute.quote), element('blockquote', notice.district.quote), primary);
    publication.append(excerpts);
    list.append(publication);
  }
  return list;
}

function refundViews(report) {
  const amount = money(report.amountMinor, report.currency);
  const base = [['Expected refund', amount], ['Return reference', report.reference], ['Check again', date(report.checkDate)]];
  return {
    start: {
      heading: 'Waiting for credit', story: 'The shop promised a refund. The practice ledger still has to confirm it.',
      facts: base, actions: [['unrelated', 'Check a same-amount credit']]
    },
    unrelated: {
      heading: 'Still waiting for this return', story: `A posted ${amount} credit arrived for another return. This errand stays open.`,
      facts: [...base, ['Other return', report.wrong.reference], ['Other credit', report.wrong.id]],
      actions: [['matched', 'Check after the matching credit']]
    },
    matched: {
      heading: 'Refund verified', status: 'verified', story: 'The practice ledger posted a credit for this exact return and amount.',
      facts: [...base.slice(0, 2), ['Posted credit', report.evidence.id], ['Posted at', checkTime(report.evidence.postedAt)]],
      actions: [['start', 'Replay refund']]
    }
  };
}

function billViews(report) {
  const { terms, paymentRef, acceptedAt, settledAt, deferred } = report;
  const amount = money(terms.amountMinor, terms.currency);
  const cap = money(terms.capMinor, terms.currency);
  const billFacts = [['Payee', terms.payee], ['Invoice', `${terms.invoiceId} · revision ${terms.revision}`], ['Standing limit', cap]];
  return {
    start: {
      heading: 'Needs your review', status: 'review', story: 'The practice biller revised this invoice above the standing limit.',
      facts: [['Earlier amount', money(terms.previousAmountMinor, terms.currency)], ['Revised amount', amount], ...billFacts],
      actions: [['approved', `Approve ${amount} once`], ['hold', 'Leave unpaid']]
    },
    hold: {
      heading: 'Left unpaid', story: 'The revised invoice is still open. You chose to keep this bill unpaid.',
      facts: [...billFacts, ['Payment attempts', deferred.attempts], ['Payments accepted', deferred.payments]],
      actions: [['start', 'Review the invoice again']]
    },
    approved: {
      heading: 'One payment approved', story: `Your approval covers ${amount} for this payee and invoice revision.`,
      facts: [...billFacts, ['Approved amount', amount], ['Approval expires', checkTime(report.approval.expiresAt)]],
      actions: [['accepted', 'Check practice payment']]
    },
    accepted: {
      heading: 'Accepted · waiting for settlement', story: 'The practice biller accepted the payment. Settlement is still missing.',
      facts: [['Amount accepted', amount], ['Payment reference', paymentRef], ['Accepted at', checkTime(acceptedAt)], ['Standing limit', cap]],
      actions: [['settled', 'Read matching settlement']]
    },
    settled: {
      heading: 'Bill settled', status: 'verified', story: 'The biller returned a settlement tied to the same accepted payment.',
      facts: [['Amount settled', amount], ['Payment reference', paymentRef], ['Settled at', checkTime(settledAt)], ['Standing limit', cap]],
      actions: [['start', 'Replay bill']]
    }
  };
}

function scholarshipViews(report) {
  const [earlier, later] = report.notices;
  const caseFacts = [['Practice application', report.subject], ['Check again', date(report.checkDate)]];
  return {
    start: {
      heading: 'Two notices to compare', story: 'Check which date belongs to the school and which belongs to the district.',
      actions: [['compared', 'Compare archived notices']]
    },
    compared: {
      heading: 'District deadline revised',
      story: `${date(earlier.district.deadline)} was the district deadline in the first notice and the institute deadline in the second. The district deadline moved to ${date(later.district.deadline)}.`,
      notices: report.notices, actions: [['saved', 'Save a practice follow-up']]
    },
    saved: {
      heading: 'Waiting for district verification', story: 'The archived Ministry notice establishes a public date. This application still needs its own district receipt.',
      facts: [...caseFacts, ['Public district deadline', date(later.district.deadline)]],
      actions: [['wrong', 'Allow a scoped read and check']]
    },
    wrong: {
      heading: 'Still waiting for this application', story: 'The practice district has a receipt for a different application. Your follow-up stays open.',
      facts: [...caseFacts, ['Other application', report.wrong]],
      actions: [['matched', 'Read the matching district receipt']]
    },
    matched: {
      heading: 'District verification complete', status: 'verified', story: 'The practice district confirmed this exact application.',
      facts: [...caseFacts, ['District receipt', report.receipt]], actions: [['start', 'Replay scholarship']]
    }
  };
}

const loading = document.querySelector('#loading');
const recovery = document.querySelector('#recovery');
const retry = document.querySelector('#retry');

async function start(retrying = false) {
  loading.hidden = false;
  loading.textContent = 'Opening the practice household…';
  recovery.hidden = true;
  if (retrying) loading.focus();
  const response = await fetch(new URL('./demo.json', import.meta.url), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('The demo evidence could not be loaded.');
  const report = await response.json();
  const views = { refund: refundViews(report.refund), bill: billViews(report.bill), scholarship: scholarshipViews(report.scholarship) };
  const transcript = document.querySelector('#announcement');
  const cases = document.querySelector('#cases');
  const reset = document.querySelector('#reset');

  function show(key, step, moving) {
    const frame = views[key][step];
    const panel = document.querySelector(`#${key} [data-view]`);
    const heading = element('p', frame.heading, 'state');
    if (frame.status) heading.dataset.outcome = frame.status;
    heading.tabIndex = -1;
    const actions = element('div', undefined, 'actions');
    for (const [next, label] of frame.actions) {
      const button = element('button', label, actions.childElementCount ? undefined : 'primary');
      button.type = 'button';
      button.addEventListener('click', () => show(key, next, true));
      actions.append(button);
    }
    const contents = [heading, element('p', frame.story)];
    if (frame.facts) contents.push(facts(frame.facts));
    if (frame.notices) contents.push(element('p', 'Archived Ministry notices · Olostep replay', 'source-label'), comparison(frame.notices));
    panel.replaceChildren(...contents, actions);
    if (moving) heading.focus();
  }

  function resetAll() {
    for (const key of Object.keys(views)) show(key, 'start', false);
  }

  resetAll();
  reset.addEventListener('click', () => {
    resetAll();
    transcript.textContent = 'The three practice errands have been reset.';
  });
  cases.hidden = false;
  reset.hidden = false;
  loading.hidden = true;
  if (retrying && (document.activeElement === loading || document.activeElement === document.body)) {
    cases.querySelector('.state').focus();
  }
}

function unavailable() {
  loading.textContent = 'The practice records could not load.';
  recovery.hidden = false;
  if (document.activeElement === loading) retry.focus();
}

retry.addEventListener('click', () => start(true).catch(unavailable));
start().catch(unavailable);

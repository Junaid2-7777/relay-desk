const day = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});
const shortDay = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', timeZone: 'UTC'
});
const checkTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});

const date = value => day.format(new Date(value));
const checked = value => `${checkTime.format(new Date(value))} IST`;
const money = (minor, currency) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(minor / 100);

function refundScenes({ amountMinor, currency, reference, wrong, evidence }) {
  const amount = money(amountMinor, currency);
  const original = [['Expected amount', amount], ['Return reference', reference]];
  return {
    start: {
      label: 'Open', title: 'Waiting for credit',
      story: 'The shop promised a refund. The ledger still needs to show a credit for this return.',
      facts: original, actions: [['unrelated', 'Check a same-amount credit']]
    },
    unrelated: {
      label: 'Still open', title: 'Credit for a different return',
      story: `The ledger posted ${amount} for another return. Your refund stays open.`,
      facts: [['Expected return', reference], ['Credit belongs to', wrong.reference]],
      actions: [['matched', 'Check the next credit']]
    },
    matched: {
      label: 'Verified', tone: 'confirmed', title: 'Refund verified',
      story: 'The ledger posted a credit for the exact return and amount.',
      facts: [['Refund posted', amount], ['Return reference', reference], ['Ledger receipt', evidence.id]],
      actions: [['start', 'Replay refund']]
    }
  };
}

function billScenes({ terms, approval, paymentRef, acceptedAt, settledAt, deferred }) {
  const amount = money(terms.amountMinor, terms.currency);
  const cap = money(terms.capMinor, terms.currency);
  const oldAmount = money(terms.previousAmountMinor, terms.currency);
  const currentInvoice = `${terms.invoiceId} · revision ${terms.revision}`;
  const payment = [['Payment reference', paymentRef], ['Standing limit', cap]];
  return {
    start: {
      label: 'Needs review', tone: 'attention', title: 'Your bill went up',
      story: `The biller revised the invoice from ${oldAmount}. The new amount exceeds your standing limit.`,
      facts: [['Revised bill', amount], ['Standing limit', cap], ['Payee', terms.payee]],
      actions: [['approved', `Approve ${amount} once`], ['deferred', 'Leave unpaid']]
    },
    deferred: {
      label: 'Open', title: 'Left unpaid',
      story: 'The revised invoice stays open.',
      facts: [['Payment attempts', deferred.attempts], ['Standing limit', cap]],
      actions: [['start', 'Review the bill again']]
    },
    approved: {
      label: 'Approved once', title: 'Payment approved',
      story: `You approved ${amount} once for this payee and invoice revision.`,
      facts: [['Payee', terms.payee], ['Invoice', currentInvoice], ['Approval expires', checked(approval.expiresAt)]],
      actions: [['accepted', 'Check practice payment']]
    },
    accepted: {
      label: 'Pending settlement', title: 'Payment accepted',
      story: 'The practice biller accepted the payment. The settlement record is still due.',
      facts: [...payment, ['Accepted at', checked(acceptedAt)]], actions: [['settled', 'Read matching settlement']]
    },
    settled: {
      label: 'Verified', tone: 'confirmed', title: 'Bill settled',
      story: `The biller confirmed settlement for this payment of ${amount}.`,
      facts: [...payment, ['Settled at', checked(settledAt)]], actions: [['start', 'Replay bill']]
    }
  };
}

function scholarshipScenes({ notices, subject, checkDate, wrong, receipt }) {
  const [earlier, newer] = notices;
  const nextCheck = date(checkDate);
  return {
    start: {
      label: 'Public notices', title: 'Which deadline moved?',
      story: 'Two Ministry notices give separate institute and district deadlines for the same scholarship.',
      facts: [['First notice', date(earlier.publishedOn)], ['Updated notice', date(newer.publishedOn)]],
      actions: [['compared', 'Compare archived notices']]
    },
    compared: {
      label: 'Dates checked', title: 'District deadline revised',
      story: `${date(newer.institute.deadline)} was the earlier district deadline. It became the later institute deadline.`,
      notices, actions: [['saved', 'Save a practice follow-up']]
    },
    saved: {
      label: 'Open', title: 'Waiting for district verification',
      story: 'You have a public deadline. The district still has to confirm this application.',
      facts: [['Application', subject], ['District deadline', date(newer.district.deadline)], ['Your next check', nextCheck]],
      actions: [['wrong', 'Allow a scoped read and check']]
    },
    wrong: {
      label: 'Still open', title: 'Receipt for a different application',
      story: 'The district receipt belongs to another application. Your follow-up stays open.',
      facts: [['Your application', subject], ['Receipt belongs to', wrong]],
      actions: [['matched', 'Read the matching district receipt']]
    },
    matched: {
      label: 'Verified', tone: 'confirmed', title: 'District verification complete',
      story: 'The practice district confirmed this exact application.',
      facts: [['Application', subject], ['District receipt', receipt]],
      actions: [['start', 'Replay scholarship']]
    }
  };
}

function element(name, content, className) {
  const node = document.createElement(name);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function factList(facts) {
  const list = element('dl', undefined, 'lab-facts');
  for (const [label, value] of facts) {
    const row = element('div');
    row.append(element('dt', label), element('dd', value));
    list.append(row);
  }
  return list;
}

function noticeComparison(notices) {
  const comparison = element('div', undefined, 'lab-notices');
  const table = element('table');
  table.append(element('caption', 'Archived Ministry notices'));
  const header = element('tr');
  for (const label of ['Stage', ...notices.map(notice => shortDay.format(new Date(notice.publishedOn)))]) {
    const cell = element('th', label);
    cell.scope = 'col';
    header.append(cell);
  }
  table.createTHead().append(header);
  const rows = table.createTBody();
  for (const [key, label] of [['institute', 'Institute'], ['district', 'District']]) {
    const row = element('tr');
    const cell = element('th', label);
    cell.scope = 'row';
    row.append(cell, ...notices.map(notice => element('td', date(notice[key].deadline))));
    rows.append(row);
  }
  const excerpts = element('details', undefined, 'lab-excerpts');
  excerpts.append(element('summary', 'Read the source passages'));
  for (const notice of notices) {
    const edition = element('div');
    const source = element('a', `Ministry notice from ${date(notice.publishedOn)}`);
    source.href = notice.url;
    source.referrerPolicy = 'no-referrer';
    edition.append(source, element('blockquote', notice.institute.quote), element('blockquote', notice.district.quote));
    excerpts.append(edition);
  }
  comparison.append(table, excerpts);
  return comparison;
}

function action(label, main, perform) {
  const button = element('button', label, main ? 'lab-button lab-button--primary' : 'lab-button');
  button.type = 'button';
  button.addEventListener('click', perform);
  return button;
}

function mount(root) {
  const tabs = [...root.querySelectorAll('[data-lab-tab]')];
  const panel = root.querySelector('[data-lab-panel]');
  const announcement = root.querySelector('[data-lab-announcement]');
  const walkthrough = document.getElementById('lab-walkthrough');
  const steps = Object.fromEntries(tabs.map(tab => [tab.dataset.labTab, 'start']));
  let selected = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
  if (selected < 0) selected = 0;
  let scenes;

  function show(moveFocus = false, change = '') {
    const key = tabs[selected].dataset.labTab;
    const step = steps[key];
    const scene = scenes[key][step];
    root.dataset.labStep = `${key}-${step}`;
    root.dataset.labTone = scene.tone ?? 'waiting';
    if (change) root.dataset.labChange = change;
    else delete root.dataset.labChange;
    const status = element('p', `Sample records · ${scene.label}`, 'lab-status');
    status.dataset.tone = root.dataset.labTone;
    const title = element('h2', scene.title, 'lab-state');
    title.tabIndex = -1;
    const content = [status, title, element('p', scene.story, 'lab-story')];
    if (scene.facts) content.push(factList(scene.facts));
    if (scene.notices) content.push(noticeComparison(scene.notices));
    const actions = element('div', undefined, 'lab-actions');
    for (const [index, [next, label]] of scene.actions.entries()) {
      actions.append(action(label, index === 0, () => {
        steps[key] = next;
        announcement.textContent = '';
        show(true, next === 'start' ? 'replay' : 'check');
      }));
    }
    content.push(actions);
    if (change === 'check') {
      const print = element('span', undefined, 'lab-print');
      print.setAttribute('aria-hidden', 'true');
      content.push(print);
    }
    panel.replaceChildren(...content);
    if (moveFocus) {
      title.focus();
      announcement.textContent = scene.story;
    }
  }

  function select(index, moveFocus = false) {
    const changed = selected !== index;
    selected = index;
    for (const [offset, tab] of tabs.entries()) {
      tab.setAttribute('aria-selected', String(offset === selected));
      tab.tabIndex = offset === selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tabs[selected].id);
    if (walkthrough) walkthrough.hash = tabs[selected].dataset.guideChapter;
    if (moveFocus) tabs[selected].focus();
    if (scenes && changed) show(false, 'case');
    announcement.textContent = '';
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const targets = {
        ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      select(targets[event.key], true);
    });
  }

  async function load(restoreFocus = false) {
    panel.setAttribute('aria-busy', 'true');
    if (restoreFocus) {
      panel.replaceChildren(element('p', 'Loading the practice demo…', 'lab-story'));
      panel.focus();
    }
    try {
      const address = new URL('./practice/demo.json', import.meta.url);
      const response = await fetch(address, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('Practice evidence is unavailable');
      const report = await response.json();
      scenes = {
        refund: refundScenes(report.refund),
        bill: billScenes(report.bill),
        scholarship: scholarshipScenes(report.scholarship)
      };
      show(restoreFocus && document.activeElement === panel, restoreFocus ? 'retry' : '');
    } catch {
      const moveFocus = restoreFocus && document.activeElement === panel;
      scenes = undefined;
      const title = element('h2', 'The demo is unavailable', 'lab-state');
      const actions = element('div', undefined, 'lab-actions');
      const retry = action('Try again', true, () => load(true));
      actions.append(retry);
      panel.replaceChildren(title, element('p', 'The practice records could not load.', 'lab-story'), actions);
      if (moveFocus) retry.focus();
      announcement.textContent = 'The practice demo could not load. Choose Try again.';
    } finally {
      panel.removeAttribute('aria-busy');
    }
  }

  panel.tabIndex = 0;
  select(selected);
  return load();
}

export const practiceReady = Promise.all(Array.from(document.querySelectorAll('[data-lab]'), mount));

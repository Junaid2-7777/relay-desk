import { billDecision, grantStateAt, reviewNeeded, visitConflictDecision } from '../shared/brief-order.mjs';
import { zonedInstant } from '../shared/evidence-time.mjs';
import { practiceBillIssuer } from '../shared/bill-terms.mjs';

const activity = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
const bookingInputTime = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23', timeZone: 'Asia/Kolkata'
});

export const when = timestamp => activity.format(new Date(timestamp));

function intervalLabel(interval) {
  const start = zonedInstant(interval.start);
  const end = zonedInstant(interval.end);
  return start < end ? `${activity.formatRange(start, end)} IST` : 'Time awaiting confirmation';
}

function bookingInputValue(timestamp) {
  if (!timestamp) return { date: '', time: '' };
  const parts = Object.fromEntries(bookingInputTime.formatToParts(new Date(timestamp)).map(({ type, value }) => [type, value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}.${parts.fractionalSecond}`
  };
}

export function money(amountMinor, currency = 'INR') {
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/u.test(currency)) return `${amountMinor} minor units (currency unclear)`;
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 0 });
  return formatter.format(amountMinor / 10 ** formatter.resolvedOptions().maximumFractionDigits);
}

function currencyDigits(currency) {
  return /^[A-Z]{3}$/u.test(currency) ? new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits : null;
}

function inputAmount(amountMinor, currency) {
  const digits = currencyDigits(currency);
  if (!digits) return String(amountMinor);
  const value = String(amountMinor).padStart(digits + 1, '0');
  return value.slice(0, -digits) + '.' + value.slice(-digits);
}

function minorAmount(text, currency) {
  const digits = currencyDigits(currency);
  const match = /^(\d+)(?:\.(\d+))?$/u.exec(text.trim());
  const fraction = match?.[2] ?? '';
  if (digits === null || !match || fraction.length > digits) return null;
  const amount = Number(match[1] + fraction.padEnd(digits, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}

export function addText(parent, tag, text) {
  const child = document.createElement(tag);
  child.textContent = text;
  parent.append(child);
  return child;
}

export function action(parent, label, callback) {
  const button = addText(parent, 'button', label);
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}

export function fact(list, name, text) {
  const title = document.createElement('dt');
  const value = document.createElement('dd');
  title.textContent = name;
  value.textContent = text;
  list.append(title, value);
  return [title, value];
}

const issues = {
  'slot-unavailable': 'A free visit within your window is unavailable.',
  'bill-permission': 'Review access to check the bill and see which payments are covered.',
  'invoice-unavailable': 'The biller has no current invoice for this account. Check again when one is available.',
  'bill-deferred': 'You left this invoice revision unpaid. A new revision can come back for review.',
  'payment-unknown': 'Check the original payment with the biller to find out whether it was accepted.',
  'payment-pending': 'The biller accepted the payment. Settlement is pending.'
};

function openReceiptStatus(record, access) {
  if (!record.receiptPlan.available) return 'No practice source is configured for this issuer. Check with the issuer directly.';
  const permission = {
    unasked: record.receiptCheck?.checkedAt ? 'Allow a read of this record in Permissions to check again.'
      : 'No successful check yet. Allow a read of this record in Permissions.',
    declined: 'You declined access. Receipt checks are paused.',
    withdrawn: 'You withdrew access. Receipt checks are paused.',
    expired: 'Access expired. Renew it in Permissions to check again.',
    'not-yet-active': 'Access starts later. Receipt checks are paused.'
  };
  if (permission[access]) return permission[access];
  if (record.issue === 'receipt-unavailable') return 'The issuer could not be reached on the last attempt. You can retry.';
  if (!record.receiptCheck?.checkedAt) return 'Ready to check this record.';
  return record.publicNotice ? 'The district record was checked. No single matching verification was found.'
    : 'This record was checked. The required receipt is still unverified.';
}

export function statusLabel(record, deskTime) {
  if (record.status === 'stopped') return 'Tracking stopped';
  if (record.kind === 'visit') {
    if (record.issue === 'reservation-unknown') return 'Booking result uncertain';
    if (record.reservation && record.conflictChoice?.choice === 'handle' &&
        record.conflictChoice.reservationId === record.reservation.id) return 'You’re handling this visit';
    if (record.issue === 'calendar-conflict' && record.reservation) {
      return visitConflictDecision(record, deskTime)?.canChoose
        ? 'Visit booked · calendar conflict' : 'Visit booked · calendar check paused';
    }
    if (record.reservation) return 'Provider confirmed';
    if (record.visitOptions) return record.visitOptions.intervals.length ? 'Free times to review' : 'No upcoming free times';
    return 'Waiting for a visit';
  }
  if (record.kind === 'bill') {
    if (record.status === 'verified') return 'Bill settled';
    if (record.status === 'accepted') return 'Payment accepted';
    if (record.issue === 'payment-unknown') return 'Payment result uncertain';
    const decision = billDecision(record, deskTime);
    if (decision?.approved) return 'Payment approved';
    if (decision?.canApprove) return 'Needs your review';
    if (record.issue === 'bill-review') return decision?.canDefer ? 'Payment on hold' : 'Invoice check paused';
    return record.issue === 'bill-deferred' ? 'Left unpaid' : 'Bill open';
  }
  if (record.kind === 'refund') return record.status === 'verified' ? 'Refund verified' : 'Waiting for credit';
  if (record.kind === 'receipt') return record.status === 'verified' ? 'Receipt verified' : 'Waiting for evidence';
  return 'Open';
}

function permissions(record) {
  if (record.receiptPlan) {
    const { issuer, subject, available } = record.receiptPlan;
    return available ? [['receipt', 'Issuer receipt', `Read receipt records for ${subject} from ${issuer}.`]] : [];
  }
  if (record.visit) {
    const window = `${when(record.visit.windowStart)} to ${when(record.visit.windowEnd)} IST`;
    return [
      ['freeBusy', 'Calendar availability', `Read only busy intervals during ${window}.`],
      ['slots', 'Provider availability', `Read offered times for ${record.visit.service} from ${record.owner}.`],
      ['reserve', 'Free booking', `Reserve one free slot during ${window}.`],
      ['calendar', 'Calendar entry', 'Add and verify the calendar entry for the confirmed reservation.']
    ];
  }
  return [
    ['invoice', 'Invoice and receipts', record.bill.issuer
      ? `Read invoice ${record.bill.invoiceId} and its payment receipts from ${record.bill.issuer}.`
      : `Read ${record.bill.invoiceId} and its payment receipts.`],
    ['payment', 'Bill payment', `Pay ${record.bill.issuer ? record.bill.invoiceId : 'this invoice'} to ${record.owner} once, up to ${money(record.capMinor, record.bill.currency)}.`]
  ];
}

function renderAccess(panel, record, run, deskTime) {
  const entries = permissions(record);
  if (!entries.length) return;
  const details = document.createElement('details');
  details.className = 'source evidence';
  addText(details, 'summary', 'Permissions');
  for (const [operation, label, description] of entries) {
    const grant = record.grants?.[operation];
    const state = grantStateAt(grant, deskTime);
    const active = state === 'allowed';
    const section = document.createElement('section');
    section.className = 'permission';
    addText(section, 'h4', label);
    addText(section, 'p', description);
    const access = {
      allowed: active ? `Allowed until ${when(grant?.expiresAt)} IST` :
        state === 'not-yet-active' ? 'Access starts later' : 'Access expired',
      withdrawn: 'Access withdrawn',
      declined: 'Access declined'
    };
    addText(section, 'p', access[grant?.status] ?? 'Access available for seven days');
    const row = document.createElement('div');
    row.className = 'actions';
    const choose = (prefix, choice) => action(row, `${prefix} ${label.toLowerCase()}`, event =>
      run('household-access', { operation, choice, revision: record.revision }, event.currentTarget));
    if (active) choose('Withdraw', 'withdrawn');
    else {
      choose('Allow', 'allowed');
      if (grant?.status !== 'declined') choose('Decline', 'declined');
    }
    section.append(row);
    details.append(section);
  }
  panel.append(details);
}

function renderBill(panel, list, record, run, deskTime) {
  const { invoice, previousInvoice, capMinor, bill, payment, settlement } = record;
  const decision = billDecision(record, deskTime);
  const reviewing = decision?.canApprove && !decision.approved;
  const terms = reviewing ? document.createElement('dl') : list;
  if (reviewing) {
    list.classList.add('bill-amounts');
    terms.className = 'facts invoice-terms';
    panel.append(terms);
  }
  if (previousInvoice && previousInvoice.revision !== invoice?.revision) {
    fact(list, invoice ? 'Previous invoice' : 'Last seen invoice', money(previousInvoice.amountMinor, previousInvoice.currency));
  }
  if (invoice) fact(list, reviewing ? 'Invoice under review' : 'Last seen invoice', money(invoice.amountMinor, invoice.currency));
  fact(list, 'Standing limit', money(capMinor, bill.currency));
  if (bill.issuer) {
    fact(list, 'Billing issuer', bill.issuer);
    if (!invoice) fact(list, 'Agreed invoice', bill.invoiceId);
    fact(list, 'Agreed payee and currency', `${bill.payee} · ${bill.currency}`);
  }
  if (invoice) {
    fact(terms, 'Invoice', `${invoice.invoiceId} · revision ${invoice.revision} · ${invoice.currency}`);
    fact(terms, 'Payee', `${invoice.payeeLabel} · ${invoice.payee}`);
  }
  if (decision) {
    if (decision.approved) {
      action(panel, 'Apply approved payment', event =>
        run('check-bill', { revision: record.revision }, event.currentTarget));
    } else if (!decision.canDefer) {
      addText(panel, 'p', 'Allow invoice and receipt access in Permissions to review this bill.');
    } else {
      const choices = document.createElement('div');
      choices.className = 'actions bill-actions';
      if (previousInvoice && previousInvoice.revision !== invoice.revision && previousInvoice.amountMinor === invoice.amountMinor) {
        addText(panel, 'p', `The biller changed revision ${previousInvoice.revision} to ${invoice.revision}. Review the updated invoice.`);
      }
      if (decision.canApprove) {
        addText(panel, 'p', bill.issuer
          ? `This one-time approval leaves this invoice’s standing limit at ${money(capMinor, bill.currency)}.`
          : `Pay once for this revision. Future bills keep the ${money(capMinor, bill.currency)} limit.`);
        action(choices, `Pay ${money(invoice.amountMinor, invoice.currency)} once`, event =>
          run('bill-choice', { choice: 'pay-once', revision: record.revision }, event.currentTarget)).className = 'primary';
      } else if (decision.exception) {
        addText(panel, 'p', 'Review bill payment access in Permissions to approve this invoice.');
      } else {
        addText(panel, 'p', 'The next household check can pay an invoice covered by your standing permission. Choose Leave unpaid to hold this revision.');
      }
      action(choices, 'Leave unpaid', event =>
        run('bill-choice', { choice: 'defer', revision: record.revision }, event.currentTarget));
      panel.append(choices);
    }
  }
  if ((record.status === 'open' && record.issue === 'payment-unknown') || record.status === 'accepted') {
    action(panel, record.payment ? 'Check settlement' : 'Check original payment', event =>
      run('check-bill', { revision: record.revision }, event.currentTarget));
  }
  if (payment) fact(list, 'Payment reference', payment.paymentRef);
  if (settlement) fact(list, 'Settled', `${when(settlement.settledAt)} IST`);
}

function renderVisitConflict(panel, record, run, deskTime) {
  const decision = visitConflictDecision(record, deskTime);
  const choice = decision?.choice;
  if (!decision?.canChoose) {
    const needed = decision?.missing.map(operation => operation === 'slots' ? 'provider availability' : 'calendar availability');
    addText(panel, 'p', needed?.length ? `Allow ${needed.join(' and ')} in Permissions to review the last seen overlap.`
      : 'Check your errands to confirm the overlap.');
    return;
  }

  addText(panel, 'p', 'Your confirmed visit and the overlapping calendar commitment stay in place.');
  if (choice !== 'handle') addText(panel, 'p', record.calendarEvent
    ? 'Choose Check your errands to check this overlap again. The visit is already on the calendar.'
    : 'When you choose Check your errands, Relay can add the original visit if the overlap clears and calendar access is allowed.');
  const actions = document.createElement('div');
  actions.className = 'actions';
  const choose = (label, selection) => action(actions, label, event =>
    run('visit-choice', { choice: selection, revision: record.revision }, event.currentTarget));
  if (choice !== 'handle') choose('I’ll contact the provider', 'handle');
  if (choice !== 'watch') choose('Recheck when I run the desk', 'watch');
  panel.append(actions);
}

function renderVisitAvailability(panel, list, record, deskTime) {
  const preview = record.visitOptions;
  if (preview) {
    for (const slot of preview.intervals) {
      fact(list, 'Free visit option', `${activity.formatRange(new Date(slot.start), new Date(slot.end))} IST`);
    }
    fact(list, 'Availability checked', `${when(preview.checkedAt)} IST`);
    fact(list, 'Checked sources', `${record.owner ?? preview.issuer} and your calendar’s busy intervals`);
    addText(panel, 'p', preview.intervals.length ? 'Booking is off. Check your errands again to refresh these times.' :
      'This check has no upcoming free times in your window. Booking is off.');
    return;
  }
  const missing = [['slots', 'Provider availability'], ['freeBusy', 'Calendar availability']]
    .filter(([operation]) => grantStateAt(record.grants?.[operation], deskTime) !== 'allowed')
    .map(([, label]) => label);
  addText(panel, 'p', missing.length
    ? `To find a free time, allow ${missing.join(' and ')} in Permissions.`
    : 'Check your errands to refresh the available times.');
}

export function renderHousehold(panel, list, record, run, deskTime) {
  const showOwner = record.owner && !(record.bill && reviewNeeded(record, deskTime) && record.invoice?.payeeLabel === record.owner);
  if (showOwner) fact(list, 'Responsible for this errand', record.owner);
  if (record.issue === 'reservation-unknown') {
    fact(list, 'Provider booking', 'Original request awaiting confirmation');
    fact(list, 'Calendar entry', 'Waiting for provider confirmation');
    if (record.status !== 'stopped') fact(list, 'Next step', 'Choose Check your errands to look up the original booking request.');
  }
  if (record.reservation) {
    fact(list, 'Provider booking', `Confirmed · ${intervalLabel(record.reservation)}`);
    fact(list, 'Provider confirmation', record.reservation.id);
    const calendar = record.calendarEvent ? 'Confirmed in the practice calendar'
      : record.issue === 'calendar-unknown' ? 'Checking the original entry' : 'Entry awaiting confirmation';
    fact(list, 'Calendar entry', calendar);
    if (record.status !== 'stopped') {
      let next = 'Choose Check your errands to check the original calendar entry with your current permissions.';
      if (record.conflictChoice?.choice === 'handle' && record.conflictChoice.reservationId === record.reservation.id) {
        next = 'You will contact the provider about this booking.';
      } else if (record.issue === 'calendar-conflict') {
        const decision = visitConflictDecision(record, deskTime);
        if (decision?.canChoose && !decision.choice) next = 'Choose how to handle the overlap.';
        if (!decision?.canChoose) next = 'Review the permissions for the overlap.';
      } else if (record.status === 'verified') next = 'The booking is on your calendar.';
      fact(list, 'Next step', next);
    }
  }
  if (record.conflict) {
    const label = visitConflictDecision(record, deskTime)?.canChoose ? 'Calendar conflict' : 'Last seen calendar conflict';
    fact(list, label, intervalLabel(record.conflict));
  }
  if (record.status !== 'stopped') {
    if (record.issue === 'visit-permission') renderVisitAvailability(panel, list, record, deskTime);
    else if (record.issue === 'calendar-conflict') renderVisitConflict(panel, record, run, deskTime);
    else if (record.issue === 'bill-permission' && record.invoice &&
             (record.invoice.payee !== record.bill.payee || record.invoice.currency !== record.bill.currency)) {
      addText(panel, 'p', `Payment is on hold. This invoice asks for ${record.invoice.currency} to ${record.invoice.payee}. This errand covers ${record.bill.currency} to ${record.bill.payee}. Check the change with the biller.`);
    }
    else if (issues[record.issue]) addText(panel, 'p', issues[record.issue]);
  }
  if (record.bill) renderBill(panel, list, record, run, deskTime);
  if (record.receiptPlan) {
    const { issuer, subject, type, status } = record.receiptPlan;
    const access = grantStateAt(record.grants?.receipt, deskTime);
    fact(list, 'Issuer', issuer);
    fact(list, 'Record reference', subject);
    fact(list, 'Required proof', record.publicNotice ? 'District verification receipt' : `${type} · ${status}`);
    if (record.status === 'open') fact(list, 'Receipt check', openReceiptStatus(record, access));
    if (record.receiptProof) {
      fact(list, 'Matching receipt', record.receiptProof.id);
      fact(list, 'Issued', `${when(record.receiptProof.occurredAt)} IST`);
    }
    if (record.receiptCheck?.checkedAt) fact(list, 'Last successful check', `${when(record.receiptCheck.checkedAt)} IST`);
    if (record.receiptCheck?.lastEventAt) fact(list, 'Last issuer event', `${when(record.receiptCheck.lastEventAt)} IST`);
    if (record.status === 'open' && record.receiptPlan.available && access === 'allowed') {
      const label = record.publicNotice ? 'Check district receipt' : 'Check issuer receipt';
      action(panel, label, event => run('check-receipt', { revision: record.revision }, event.currentTarget));
    }
  }
  if (record.status !== 'stopped') renderAccess(panel, record, run, deskTime);
}

function showReceiptProofChoices(form, sources, recordId, draft) {
  const issuer = form.elements.namedItem('issuer');
  const type = form.elements.namedItem('type');
  const status = form.elements.namedItem('status');
  const group = document.createElement('div');
  const label = addText(group, 'label', 'Proof offered by this issuer');
  const choices = document.createElement('select');
  choices.id = `receipt-proofs-${recordId}`;
  label.htmlFor = choices.id;
  group.append(choices);
  form.querySelector(`label[for="${CSS.escape(type.id)}"]`).before(group);
  let rules = [];
  let currentIssuer;
  function clearChoice() {
    if (draft.proofChoice && draft.proofChoice.type === type.value && draft.proofChoice.status === status.value) {
      type.value = '';
      status.value = '';
    }
    delete draft.proofChoice;
  }
  function refresh() {
    const nextIssuer = issuer.value.trim();
    if (nextIssuer === currentIssuer) return;
    currentIssuer = nextIssuer;
    rules = sources.find(source => source.issuer === currentIssuer)?.proofTypes ?? [];
    if (draft.proofChoice && draft.proofChoice.issuer !== currentIssuer) clearChoice();
    group.hidden = rules.length === 0;
    choices.replaceChildren();
    addText(choices, 'option', 'Choose a proof or enter your own').value = '';
    for (const [index, rule] of rules.entries()) {
      const option = addText(choices, 'option', `${rule.type} · ${rule.status}`);
      option.value = String(index);
      if (draft.proofChoice?.type === rule.type && draft.proofChoice.status === rule.status) option.selected = true;
    }
  }
  issuer.addEventListener('input', refresh);
  issuer.addEventListener('change', refresh);
  choices.addEventListener('change', () => {
    const rule = choices.value === '' ? undefined : rules[Number(choices.value)];
    if (!rule) return clearChoice();
    draft.proofChoice = { issuer: currentIssuer, ...rule };
    type.value = rule.type;
    status.value = rule.status;
  });
  for (const field of [type, status]) {
    field.addEventListener('input', () => { delete draft.proofChoice; choices.value = ''; });
  }
  refresh();
}

export function renderPracticeSetup(panel, record, sources, run, onEdit) {
  const editingVisit = record.visitPlanEditable === true;
  const editingRefund = Boolean(record.refund);
  const editingBill = record.billPlanEditable === true;
  const editing = editingVisit || editingRefund || editingBill || Boolean(record.receiptPlan);
  const checkedItem = editingVisit ? 'visit' : editingRefund ? 'refund' : editingBill ? 'invoice' : 'receipt';
  let suggestion = record.receiptPlan ?? record.practicePlan ?? {};
  if (!editing && record.kind === 'refund' && !record.publicNotice && suggestion.capability !== 'visit' &&
      !suggestion.issuer && !suggestion.status) {
    suggestion = { capability: 'refund', subject: suggestion.subject };
  }
  if (editingVisit) suggestion = { ...record.visit, capability: 'visit' };
  if (editingRefund) suggestion = {
    capability: 'refund', subject: record.refund.reference,
    amount: inputAmount(record.refund.amountMinor, record.refund.currency)
  };
  if (editingBill) suggestion = { ...record.bill, capability: 'bill', subject: record.bill.invoiceId, cap: inputAmount(record.capMinor, record.bill.currency) };
  const details = document.createElement('details');
  details.className = 'source evidence';
  const summary = addText(details, 'summary', editing ? `Edit ${checkedItem} check` : 'Set up a practice check');
  addText(details, 'p', editingVisit
    ? 'Changing the provider, service, reference or booking window requires fresh permissions.' : editingRefund
    ? 'Changing the return or amount requires fresh permissions.' : editingBill
    ? 'Changing the invoice, payee, currency or standing limit requires fresh permissions.' : editing
    ? 'Changing the issuer or record reference requires fresh permission to read it.'
    : 'Review the source and exact record reference before agreeing to this check. You can allow access separately after saving.');
  const form = document.createElement('form');
  form.noValidate = true;
  form.className = 'setup';
  const select = document.createElement('select');
  select.id = `capability-${record.id}`;
  addText(select, 'option', 'Watch for a receipt').value = 'receipt';
  addText(select, 'option', 'Track a practice refund').value = 'refund';
  addText(select, 'option', 'Check and pay a practice invoice').value = 'bill';
  addText(select, 'option', 'Reserve a free slot').value = 'visit';
  select.value = suggestion.capability ?? (record.kind === 'refund' ? 'refund' : 'receipt');
  const fields = document.createElement('div');
  const submit = addText(form, 'button', editing ? `Save ${checkedItem} check` : 'Save agreed check');
  submit.type = 'submit';
  form.prepend(fields);
  if (!editing) {
    const typeLabel = addText(form, 'label', 'What should Relay do?');
    typeLabel.htmlFor = select.id;
    form.prepend(typeLabel, select);
  }
  const common = [['issuer', 'Issuer identifier'], ['subject', 'Record reference']];
  const variants = {
    receipt: [['type', 'Record type'], ['status', 'Required status']],
    visit: [['service', 'Service identifier']]
  };
  const bookingWindows = [['windowStart', 'Earliest'], ['windowEnd', 'Latest']];
  const initialCapability = select.value;
  const drafts = new Map();
  const formValues = () => Object.fromEntries(new FormData(form));
  let visibleCapability;
  let rebuildingFields = false;
  function appendField(parent, name, label, type, value) {
    const tag = addText(parent, 'label', label);
    const input = document.createElement('input');
    input.id = `setup-${name}-${record.id}`;
    input.name = name;
    input.type = type;
    if (type === 'time') input.step = 'any';
    if (type === 'text') input.maxLength = 100;
    input.required = true;
    input.value = value;
    tag.htmlFor = input.id;
    parent.append(input);
    if (type !== 'text') {
      const readback = addText(parent, 'output', input.value);
      readback.className = 'booking-value';
      readback.setAttribute('aria-hidden', 'true');
      input.addEventListener('input', () => { readback.textContent = input.value; });
    }
  }
  function showFields() {
    rebuildingFields = true;
    visibleCapability = select.value;
    fields.replaceChildren();
    if (select.value === 'receipt' && sources.length) {
      addText(fields, 'p', sources.map(source => `${source.label} (${source.issuer})`).join(' · '));
    }
    if (select.value === 'refund') {
      addText(fields, 'p', 'Use a synthetic return from Demo shop. Its shop thread can report a promise. A matching posted credit in the practice INR ledger settles the refund.');
    }
    if (select.value === 'bill') {
      addText(fields, 'p', `The synthetic billing issuer is ${practiceBillIssuer}. Choose a standing limit of 0 to review every payment.`);
    }
    const inputs = select.value === 'refund' ? [['subject', 'Practice return reference'], ['amount', 'Expected amount (INR)']]
      : select.value === 'bill' ? [['subject', 'Practice invoice reference'], ['payee', 'Payee identifier'], ['currency', 'Currency'], ['cap', 'Standing limit in this currency']]
      : [...common, ...variants[select.value]];
    for (const [name, label] of inputs) {
      const value = select.value === initialCapability ? suggestion[name] : '';
      appendField(fields, name, label, 'text', value || (name === 'type' ? 'receipt' : name === 'currency' ? 'INR' : ''));
      if (name === 'amount' || name === 'cap') form.elements.namedItem(name).inputMode = 'decimal';
    }
    if (select.value === 'visit') {
      for (const [name, label] of bookingWindows) {
        const { date, time } = bookingInputValue(suggestion[name]);
        appendField(fields, `${name}Date`, `${label} date`, 'date', date);
        appendField(fields, `${name}Time`, `${label} time (IST)`, 'time', time);
      }
    }
    let draft = drafts.get(visibleCapability);
    if (!draft) {
      const values = formValues();
      draft = { initial: JSON.stringify(values), values };
      const agreed = record.receiptPlan;
      if (visibleCapability === 'receipt' && agreed && sources.find(source => source.issuer === agreed.issuer)
        ?.proofTypes?.some(rule => rule.type === agreed.type && rule.status === agreed.status)) {
        draft.proofChoice = agreed;
      }
      drafts.set(visibleCapability, draft);
    } else {
      for (const [name, value] of Object.entries(draft.values)) {
        const input = form.elements.namedItem(name);
        input.value = value;
        if (input.type !== 'text') input.dispatchEvent(new Event('input'));
      }
    }
    if (select.value === 'receipt') showReceiptProofChoices(form, sources, record.id, draft);
    rebuildingFields = false;
  }
  select.addEventListener('change', () => {
    drafts.get(visibleCapability).values = formValues();
    showFields();
  });
  showFields();
  const discard = action(form, 'Discard changes', () => {
    drafts.clear();
    select.value = initialCapability;
    showFields();
    updateDraftState();
    details.open = false;
    summary.focus();
  });
  function updateDraftState() {
    // Removing a focused input can fire change while the next set of fields is still being built.
    if (rebuildingFields) return;
    drafts.get(visibleCapability).values = formValues();
    const dirty = select.value !== initialCapability || [...drafts.values()].some(draft => JSON.stringify(draft.values) !== draft.initial);
    discard.hidden = !dirty;
    onEdit(dirty, details);
  }
  discard.hidden = true;
  form.addEventListener('input', updateDraftState);
  form.addEventListener('change', updateDraftState);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = formValues();
    if (select.value === 'refund') {
      values.amountMinor = minorAmount(values.amount, 'INR');
      delete values.amount;
    }
    if (select.value === 'bill') {
      values.issuer = practiceBillIssuer;
      values.currency = values.currency.trim().toUpperCase();
      values.capMinor = minorAmount(values.cap, values.currency);
      delete values.cap;
    }
    if (select.value === 'visit') {
      for (const [name] of bookingWindows) {
        const date = values[`${name}Date`];
        const time = values[`${name}Time`];
        const normalizedTime = time?.length === 5 ? `${time}:00` : time;
        delete values[`${name}Date`];
        delete values[`${name}Time`];
        values[name] = date && normalizedTime ? `${date}T${normalizedTime}+05:30` : '';
      }
    }
    run('setup', { ...values, capability: select.value, revision: record.revision }, submit);
  });
  details.append(form);
  panel.append(details);
}

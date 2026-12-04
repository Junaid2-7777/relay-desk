import { createHash } from 'node:crypto';
import { evidenceInstant } from '../shared/evidence-time.mjs';
import { billSourceMatches } from '../shared/bill-terms.mjs';
import { grantStateAt } from '../shared/grant-time.mjs';
import { activeGrant, sameInvoice } from './household.mjs';

function sameSubject(left, right) {
  return left && right && left.invoiceId === right.invoiceId && left.payee === right.payee && left.currency === right.currency;
}

export function invoiceGrant(record, terms, now) {
  const grant = record?.grants?.invoice;
  return grant?.operation === 'invoice' && activeGrant(grant, now) && sameSubject(grant.scope, terms) &&
    billSourceMatches(record.bill, grant.scope) ? grant : null;
}

function paymentGrant(record, terms, now) {
  const grant = record?.grants?.payment;
  const scope = grant?.scope;
  return grant?.operation === 'payment' && activeGrant(grant, now) && sameSubject(record.bill, terms) &&
    scope?.payee === terms.payee && scope.currency === terms.currency && scope.capMinor === record.capMinor &&
    billSourceMatches(record.bill, scope) ? grant : null;
}

function exactApprovalState(record, terms, grant, now) {
  const approval = record.approval;
  return approval?.grantRevision === grant.revision && sameInvoice(approval, terms) ? grantStateAt(approval, now) : null;
}

function allowsAmount(record, terms, grant, now, requireApproval) {
  const { capMinor } = grant.scope;
  return Number.isSafeInteger(capMinor) && capMinor >= 0 &&
    ((!requireApproval && terms.amountMinor <= capMinor) || exactApprovalState(record, terms, grant, now) === 'allowed');
}

function allowsSpend({ amountMinor }, { maxCount, budgetMinor }, { spentMinor, count }) {
  return Number.isSafeInteger(maxCount) && count < maxCount &&
    (budgetMinor === undefined || (Number.isSafeInteger(budgetMinor) && spentMinor + amountMinor <= budgetMinor));
}

function paymentIntent(id, { invoiceId, revision, payee, amountMinor, currency }) {
  const identity = JSON.stringify([id, invoiceId, revision, payee, amountMinor, currency]);
  const key = `pay-${createHash('sha256').update(identity).digest('hex')}`;
  return { key, invoiceId, revision, payee, amountMinor, currency };
}

function isNativePayment(payment, intent) {
  return payment?.status === 'accepted' && payment.key === intent.key && sameInvoice(payment, intent) &&
    typeof payment.paymentRef === 'string' && payment.paymentRef.length > 0 && Number.isFinite(evidenceInstant(payment.acceptedAt));
}

function canReadInvoice(record, current, terms, now, readTime) {
  const original = invoiceGrant(record, terms, now);
  const fresh = invoiceGrant(current, terms, readTime);
  return original && fresh && fresh.revision === original.revision && current.status !== 'stopped';
}

function readUnderGrant(record, terms, journal, now, read) {
  return journal.dispatch(record.id, (current, currentTime) => {
    const authorize = at => canReadInvoice(record, current, terms, now, at);
    return authorize(currentTime ?? now) ? read(authorize) : undefined;
  });
}

function recoverPayment(record, fixture, journal, now) {
  return journal.dispatch(record.id, (current, currentTime) => {
    const original = journal.latest(record.id, 'pay');
    if (!original || original.status === 'blocked') return null;
    const authorize = at => canReadInvoice(record, current, original.payload, now, at);
    if (!authorize(currentTime ?? now)) return { issue: 'payment-unknown' };
    const payment = fixture.paymentByKey(original.key, authorize);
    if (isNativePayment(payment, original.payload)) {
      journal.mark(original.key, 'committed');
      return { payment };
    }
    if (payment !== null || original.status === 'committed') return { issue: 'payment-unknown' };
    journal.mark(original.key, 'blocked');
    return null;
  });
}

function presentPayment(record, payment, fixture, journal, now) {
  const matching = readUnderGrant(record, payment, journal, now, authorize => fixture.readSettlement(payment.paymentRef, authorize));
  const settledAt = evidenceInstant(matching?.settledAt);
  const settlement = matching?.status === 'settled' && matching.paymentRef === payment.paymentRef &&
    sameInvoice(matching, payment) && settledAt >= evidenceInstant(payment.acceptedAt) && settledAt <= +now ? matching : null;
  const approval = record.approval?.status === 'allowed' && sameInvoice(record.approval, payment)
    ? { ...record.approval, status: 'consumed' }
    : record.approval;
  return { ...record, approval, payment, settlement, status: settlement ? 'verified' : 'accepted',
    issue: settlement ? null : 'payment-pending' };
}

function openWith(record, issue) {
  return { ...record, status: 'open', issue };
}

function knownFailure(error) {
  return error?.code === 'not-authorized' || error?.code === 'invoice-changed' || error?.code === 'invalid-payment';
}

export function runBill(record, fixture, journal, clockNow, { requireApproval = false } = {}) {
  const now = new Date(clockNow);
  if (record.status === 'verified' || record.status === 'stopped') return record;
  if (record.payment) return presentPayment(record, record.payment, fixture, journal, now);

  const recovered = recoverPayment(record, fixture, journal, now);
  if (recovered?.payment) return presentPayment(record, recovered.payment, fixture, journal, now);
  if (recovered?.issue) return openWith(record, recovered.issue);

  const readGrant = invoiceGrant(record, record.bill, now);
  const invoice = readUnderGrant(record, record.bill, journal, now, authorize => fixture.readInvoice(record.bill.invoiceId, authorize));
  if (invoice === undefined) return openWith(record, 'bill-permission');
  if (!invoice) {
    return openWith({ ...record, previousInvoice: record.invoice ?? record.previousInvoice, invoice: null, approval: null }, 'invoice-unavailable');
  }
  const spendGrant = paymentGrant(record, invoice, now);
  const updated = {
    ...record,
    invoice,
    previousInvoice: record.invoice && !sameInvoice(record.invoice, invoice) ? record.invoice : record.previousInvoice,
    approval: spendGrant && ['allowed', 'not-yet-active'].includes(exactApprovalState(record, invoice, spendGrant, now)) ? record.approval : null,
    deferred: sameInvoice(record.deferred, invoice) ? record.deferred : null
  };
  if (updated.deferred) return openWith(updated, 'bill-deferred');
  if (!spendGrant) return openWith(updated, 'bill-permission');
  if (!allowsAmount(updated, invoice, spendGrant, now, requireApproval)) return openWith(updated, 'bill-review');

  const payload = paymentIntent(record.id, invoice);
  const prepared = journal.prepare(record.id, 'pay', payload.key, payload);
  if (prepared.status !== 'prepared') return openWith(updated, 'payment-unknown');
  let outcome;
  try {
    outcome = journal.dispatch(record.id, (current, currentTime, readClock) => {
      const active = journal.latest(record.id, 'pay');
      if (active?.key !== payload.key || active.status !== 'prepared') return { issue: 'payment-unknown' };
      const time = currentTime ?? now;
      const currentRead = invoiceGrant(current, payload, time);
      const currentSpend = paymentGrant(current, payload, time);
      if (!currentRead || !currentSpend || currentRead.revision !== readGrant.revision ||
          currentSpend.revision !== spendGrant.revision || current.status === 'stopped' || sameInvoice(current.deferred, payload)) {
        journal.mark(payload.key, 'blocked');
        return { issue: 'bill-permission' };
      }

      let payment;
      try {
        payment = fixture.pay(payload, (terms, totals) => {
          const commitTime = readClock();
          return activeGrant(currentRead, commitTime) && activeGrant(currentSpend, commitTime) &&
            sameInvoice(terms, payload) && allowsAmount(current, terms, currentSpend, commitTime, requireApproval) &&
            allowsSpend(terms, currentSpend.scope, totals);
        });
      } catch (error) {
        const blocked = knownFailure(error);
        journal.mark(payload.key, blocked ? 'blocked' : 'unknown');
        return blocked ? { issue: 'bill-review', rejected: true } : { issue: 'payment-unknown' };
      }
      if (!isNativePayment(payment, payload)) {
        journal.mark(payload.key, 'unknown');
        return { issue: 'payment-unknown' };
      }
      journal.mark(payload.key, 'committed');
      return { payment };
    });
  } catch {
    return openWith(updated, 'payment-unknown');
  }

  if (outcome.issue) {
    return openWith(outcome.rejected ? { ...updated, approval: null } : updated, outcome.issue);
  }
  return presentPayment(updated, outcome.payment, fixture, journal, now);
}

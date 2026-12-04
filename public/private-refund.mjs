import { latestReportedCredits, reportedTotal } from '../shared/private-refund.mjs';
import { addText, money } from './household.mjs';

function input(form, label, decimal = false) {
  const wrapper = addText(form, 'label', label);
  const field = document.createElement('input');
  field.required = true;
  field.maxLength = decimal ? 13 : 100;
  if (decimal) {
    field.inputMode = 'decimal';
    field.pattern = '[0-9]+([.][0-9]{1,2})?';
  }
  wrapper.append(field);
  return field;
}

function paise(value) {
  const [rupees, fraction = ''] = value.split('.');
  return Number(rupees + fraction.padEnd(2, '0'));
}

export function renderPrivateRefund(panel, record, request, replaceCard, timeFormat) {
  const scope = record.privateRefund;
  if (!scope && record.status !== 'open') return;
  const details = document.createElement('details');
  details.className = 'source evidence refund-reports';
  details.id = `refund-reports-${record.id}`;
  addText(details, 'summary', scope ? 'Your reported refund credits' : 'Track a refund in instalments');
  panel.append(details);
  const credits = latestReportedCredits(scope?.events ?? []);
  if (scope) {
    const total = reportedTotal(credits);
    const remaining = scope.expectedMinor - total;
    addText(details, 'p', `Return ${scope.reference} · ${money(scope.expectedMinor)} expected`);
    addText(details, 'p', remaining === 0 ? `You reported the full ${money(total)} received.` :
      `You reported ${money(total)} received. ${money(Math.abs(remaining))} ${remaining > 0 ? 'remains' : 'above the expected refund'}.`);
    if (scope.events.length) {
      const history = document.createElement('ol');
      for (const event of scope.events) {
        const entry = addText(history, 'li', `You ${event.choice === 'correct' ? 'corrected' : 'reported'} ${event.receipt}${event.choice === 'correct' ? ' to' : ' at'} ${money(event.amountMinor)}. `);
        const time = addText(entry, 'time', timeFormat.format(new Date(event.recordedAt)));
        time.dateTime = event.recordedAt;
        time.dataset.privateSaved = '';
      }
      details.append(history);
    }
  }
  if (record.status !== 'open') return;
  addText(details, 'p', scope
    ? 'Record only credits you saw in your account. Each receipt counts once. You decide when to mark the errand resolved.'
    : 'Set the return and expected INR amount. Use Record what happened for a shop promise or processor trace.');

  function formFor(parent, choice, label) {
    const form = document.createElement('form');
    parent.append(form);
    const fields = document.createElement('fieldset');
    form.append(fields);
    const correction = choice === 'correct';
    const setup = choice === 'setup';
    let receipt;
    const reference = correction ? null : input(fields, setup ? 'Return reference' : 'Return reference on this credit');
    if (correction) {
      const wrapper = addText(fields, 'label', 'Receipt to correct');
      receipt = document.createElement('select');
      receipt.required = true;
      const placeholder = addText(receipt, 'option', 'Choose a receipt');
      placeholder.value = '';
      placeholder.disabled = placeholder.selected = true;
      for (const entry of credits.values()) {
        addText(receipt, 'option', `${entry.receipt} · ${money(entry.amountMinor)}`).value = entry.receipt;
      }
      wrapper.append(receipt);
      addText(fields, 'p', 'Enter zero to withdraw this credit. The original report stays in its history.');
    } else if (!setup) receipt = input(fields, 'Credit receipt reference');
    const amount = input(fields, correction ? 'Corrected amount (INR)' : setup ? 'Expected refund (INR)' : 'Credit amount (INR)', true);
    if (setup && scope) {
      reference.value = scope.reference;
      amount.value = (scope.expectedMinor / 100).toFixed(2);
    }
    addText(fields, 'button', label).type = 'submit';
    const message = addText(form, 'p', '');
    message.setAttribute('role', 'status');
    form.addEventListener('input', () => { form.dataset.creditDirty = ''; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (fields.disabled) return;
      fields.disabled = true;
      try {
        const body = { choice, reference: reference?.value.trim() ?? scope.reference, currency: 'INR', amountMinor: paise(amount.value),
          revision: record.revision, ...(receipt && { receipt: receipt.value.trim() }) };
        const result = await request(`/api/errands/${record.id}/reported-credit`, { method: 'POST', body });
        delete form.dataset.creditDirty;
        if (result.revision === record.revision) {
          message.textContent = 'Already recorded. The total is unchanged.';
          return;
        }
        replaceCard(result);
        const updated = document.getElementById(details.id);
        if (updated && !updated.closest('article')?.hidden) {
          updated.open = true;
          updated.querySelector('summary').focus();
        }
      } catch (error) { message.textContent = error.message; }
      finally { fields.disabled = false; }
    });
  }
  formFor(details, scope ? 'record' : 'setup', scope ? 'Record this credit' : 'Save refund details');
  if (scope && !credits.size) {
    const edit = document.createElement('details');
    addText(edit, 'summary', 'Edit refund details');
    details.append(edit);
    formFor(edit, 'setup', 'Save refund details');
  }
  if (credits.size) {
    const correction = document.createElement('details');
    addText(correction, 'summary', 'Correct a credit');
    details.append(correction);
    formFor(correction, 'correct', 'Save credit correction');
  }
}

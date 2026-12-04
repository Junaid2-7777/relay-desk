import { action, addText } from './household.mjs';

export function renderPrivateDeletion(panel, id, request, onDeleted) {
  const details = document.createElement('details');
  details.className = 'source evidence';
  const summary = addText(details, 'summary', 'Delete this errand');
  addText(details, 'p', 'Deletion removes this note, its updates, saved draft and resolution history from this desk. Previously downloaded backups keep their copies.');
  const info = addText(details, 'p', '');
  info.setAttribute('role', 'status');
  let token;
  const path = `/api/errands/${id}`;
  const review = action(details, 'Review deletion', async () => {
    review.disabled = true;
    try {
      const plan = await request(path + '/delete-preview');
      if (!details.open || !details.isConnected) return;
      token = plan.token;
      const credits = plan.creditReports === undefined ? '' : `, ${plan.creditReports} personal credit reports`;
      info.textContent = `Delete “${plan.goal}” with ${plan.updates} follow-up entries, ${plan.hasDraft ? 1 : 0} saved drafts${credits} and ${plan.reports} resolution history entries?`;
      review.hidden = true;
      confirm.hidden = cancel.hidden = false;
      cancel.focus();
    } catch (error) {
      info.textContent = error.message;
    } finally {
      review.disabled = false;
    }
  });
  const cancel = action(details, 'Keep errand', () => { details.open = false; summary.focus(); });
  const confirm = action(details, 'Delete from this desk', async () => {
    if (!token) return;
    confirm.disabled = cancel.disabled = true;
    try {
      await request(path, { method: 'DELETE', body: { token } });
      onDeleted();
    } catch (error) {
      info.textContent = error.message;
      if (error.code === 'delete-conflict') {
        token = undefined;
        confirm.hidden = cancel.hidden = true;
        review.hidden = false;
        review.focus();
      }
    } finally {
      confirm.disabled = cancel.disabled = false;
    }
  });
  cancel.hidden = confirm.hidden = true;
  details.addEventListener('toggle', () => {
    if (details.open) return;
    token = undefined;
    info.textContent = '';
    review.hidden = false;
    cancel.hidden = confirm.hidden = true;
  });
  panel.append(details);
}

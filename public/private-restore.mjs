import { maximumPrivateBackupBytes } from '../shared/private-backup.mjs';

const errandCount = count => `${count} ${count === 1 ? 'errand' : 'errands'}`;

export function bindPrivateRestore(request, reloadDesk) {
  const get = id => document.getElementById(id);
  const form = get('private-restore');
  const input = get('backup-file');
  const previewButton = get('preview-backup');
  const applyButton = get('apply-backup');
  const preview = get('restore-preview');
  const status = get('restore-status');
  const error = get('restore-error');
  let plan;
  let busy = false;

  function setBusy(value) {
    busy = value;
    input.disabled = value;
    for (const control of [previewButton, applyButton]) control.setAttribute('aria-disabled', String(value));
  }

  function clearPreview() {
    plan = undefined;
    preview.hidden = true;
    status.textContent = '';
    error.textContent = '';
  }

  input.addEventListener('change', clearPreview);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    clearPreview();
    const file = input.files[0];
    if (!file || file.size > maximumPrivateBackupBytes) {
      error.textContent = file ? 'Choose a backup no larger than 32 MiB.' : 'Choose a Relay Desk backup.';
      input.focus();
      return;
    }
    setBusy(true);
    status.textContent = 'Checking your backup…';
    try {
      plan = await request('/api/private/restore/preview', { method: 'POST', file });
      get('restore-add').textContent = plan.add;
      get('restore-existing').textContent = plan.alreadySaved;
      get('restore-keep').textContent = plan.keepLocal;
      applyButton.hidden = plan.add === 0;
      applyButton.textContent = `Restore ${errandCount(plan.add)}`;
      preview.hidden = false;
      status.textContent = plan.add ? '' : 'This backup has no errands to add.';
      if (document.activeElement === previewButton) get('restore-heading').focus();
    } catch (failure) {
      status.textContent = '';
      error.textContent = failure.message;
    } finally {
      setBusy(false);
    }
  });

  applyButton.addEventListener('click', async () => {
    if (busy || !plan?.add) return;
    setBusy(true);
    status.textContent = 'Restoring your errands…';
    error.textContent = '';
    try {
      const { added } = await request('/api/private/restore', {
        method: 'POST', file: input.files[0], previewToken: plan.previewToken
      });
      const moveFocus = document.activeElement === applyButton;
      clearPreview();
      input.value = '';
      status.textContent = `Restored ${errandCount(added)}.`;
      if (moveFocus) status.focus();
      try {
        await reloadDesk();
      } catch {
        status.textContent += ' Reload the desk to see them.';
      }
      if (moveFocus && document.activeElement === document.body) status.focus();
    } catch (failure) {
      if (failure.code === 'private-restore-conflict') {
        const moveFocus = document.activeElement === applyButton;
        clearPreview();
        if (moveFocus) previewButton.focus();
      }
      status.textContent = '';
      error.textContent = failure.message;
    } finally {
      setBusy(false);
    }
  });
}

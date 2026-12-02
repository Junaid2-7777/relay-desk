const setupCopy = document.querySelector('[data-copy-setup]');
const commands = document.querySelector('[data-setup-commands]');
const copyLabel = document.querySelector('[data-copy-label]');
const copyStatus = document.querySelector('[data-copy-status]');
let restoreCopyLabel;

setupCopy.hidden = false;
setupCopy.addEventListener('click', async () => {
  window.clearTimeout(restoreCopyLabel);
  try {
    await navigator.clipboard.writeText(commands.textContent.trim());
    copyLabel.textContent = 'Copied';
    copyStatus.textContent = 'Setup commands copied.';
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(commands);
    selection.removeAllRanges();
    selection.addRange(range);
    copyLabel.textContent = 'Selected';
    copyStatus.textContent = 'Setup commands selected. Use your usual copy shortcut.';
  }
  restoreCopyLabel = window.setTimeout(() => {
    copyLabel.textContent = 'Copy commands';
    copyStatus.textContent = '';
  }, 2700);
});

for (const link of document.querySelectorAll('[data-open-case]')) {
  link.addEventListener('click', () => {
    document.querySelector(`[data-lab-tab="${link.dataset.openCase}"]`)?.click();
  });
}

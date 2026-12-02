import { privatePortfolio } from '../shared/private-portfolio.mjs';

export function bindPrivateWorkspace(errands) {
  const get = id => document.getElementById(id);
  const workspace = get('private-workspace');
  const filters = get('private-filters');
  const dueSummary = get('private-due');
  const attentionLabel = get('private-attention');
  const showDue = get('private-show-due');
  const search = get('private-search');
  const view = get('private-view');
  const results = get('private-results');
  const empty = get('private-no-results');
  let records = [];
  let today;
  let enabled = false;

  function render() {
    const { visible, attention } = privatePortfolio(records, { today, view: view.value, query: search.value });
    const ids = new Set(visible.map(record => `errand-${record.id}`));
    for (const card of errands.querySelectorAll('article')) card.hidden = !ids.has(card.id);
    empty.hidden = !records.length || visible.length > 0;
    const { today: dueToday, overdue } = attention;
    dueSummary.hidden = dueToday + overdue === 0;
    attentionLabel.textContent = [dueToday && `${dueToday} to check today`, overdue && `${overdue} overdue`].filter(Boolean).join(' · ');
    const searching = Boolean(search.value.trim());
    showDue.hidden = view.value === 'due' && !searching;
    const filtered = view.value !== 'all' || searching;
    filters.hidden = !filtered && records.length < 2 && records.every(record => record.status === 'open');
    results.textContent = filtered
      ? `Showing ${visible.length} of ${records.length} ${records.length === 1 ? 'errand' : 'errands'}`
      : '';
  }

  function reset() {
    search.value = '';
    view.value = 'all';
    render();
  }

  search.addEventListener('input', render);
  view.addEventListener('change', render);
  showDue.addEventListener('click', () => {
    search.value = '';
    view.value = 'due';
    render();
    results.focus();
  });
  get('private-reset').addEventListener('click', () => {
    reset();
    (filters.hidden ? get('errands-heading') : search).focus();
  });

  return {
    update(items, day, privateMode) {
      records = items;
      today = day;
      enabled = Boolean(privateMode);
      workspace.hidden = !enabled || !records.length;
      if (enabled) render();
      else empty.hidden = true;
    },
    reveal(card) {
      if (enabled && card?.hidden) reset();
    },
    focusResults(message) {
      if (message) results.textContent = [message, results.textContent].filter(Boolean).join(' ');
      (results.textContent ? results : get('errands-heading')).focus();
    }
  };
}

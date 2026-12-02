import { privatePortfolio } from '../shared/private-portfolio.mjs';

export function bindPrivateWorkspace(errands) {
  const get = id => document.getElementById(id);
  const workspace = get('private-workspace');
  const filters = get('private-filters');
  const attentionPanel = get('private-due');
  const attentionLabel = get('private-attention');
  const showDue = get('private-show-due');
  const showUnscheduled = get('private-show-unscheduled');
  const search = get('private-search');
  const view = get('private-view');
  const results = get('private-results');
  const empty = get('private-no-results');
  const emptyMessage = empty.querySelector('p');
  let records = [];
  let today;
  let enabled = false;

  function render() {
    const { visible, attention } = privatePortfolio(records, { today, view: view.value, query: search.value });
    const ids = new Set(visible.map(record => `errand-${record.id}`));
    for (const card of errands.querySelectorAll('article')) card.hidden = !ids.has(card.id);
    empty.hidden = !records.length || visible.length > 0;
    const searching = Boolean(search.value.trim());
    emptyMessage.textContent = view.value === 'unscheduled' && !searching
      ? 'No open errands without a check date.'
      : 'No errands match these filters.';
    const { today: dueToday, overdue, unscheduled } = attention;
    attentionPanel.hidden = dueToday + overdue + unscheduled === 0;
    attentionLabel.textContent = [
      dueToday && `${dueToday} to check today`,
      overdue && `${overdue} overdue`,
      unscheduled && `${unscheduled} without a check date`
    ].filter(Boolean).join(' · ');
    showDue.hidden = dueToday + overdue === 0 || (view.value === 'due' && !searching);
    showUnscheduled.hidden = unscheduled === 0 || (view.value === 'unscheduled' && !searching);
    const filtered = view.value !== 'all' || searching;
    filters.hidden = !filtered && records.length < 2 && records.every(record => record.status === 'open');
    results.textContent = filtered
      ? `Showing ${visible.length} of ${records.length} ${records.length === 1 ? 'errand' : 'errands'}`
      : '';
  }

  function show(viewName) {
    search.value = '';
    view.value = viewName;
    render();
  }

  search.addEventListener('input', render);
  view.addEventListener('change', render);
  function showAndFocus(viewName) {
    show(viewName);
    results.focus();
  }
  showDue.addEventListener('click', () => showAndFocus('due'));
  showUnscheduled.addEventListener('click', () => showAndFocus('unscheduled'));
  get('private-reset').addEventListener('click', () => {
    show('all');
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
      if (enabled && card?.hidden) show('all');
    },
    focusResults(message) {
      if (message) results.textContent = [message, results.textContent].filter(Boolean).join(' ');
      (results.textContent ? results : get('errands-heading')).focus();
    }
  };
}

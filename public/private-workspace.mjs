import { privatePortfolio } from '../shared/private-portfolio.mjs';

export function bindPrivateWorkspace(errands, request) {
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
  let updateMatches = new Map();
  let searchVersion = 0;
  let searchedQuery = '';
  let searchTimer;
  let searchError = '';

  function render() {
    const { visible, attention } = privatePortfolio(records, { today, view: view.value, query: search.value, updateMatches });
    const ids = new Set(visible.map(record => `errand-${record.id}`));
    const stopped = records.filter(record => record.status === 'stopped').length;
    get('download-errands').textContent = `Download all ${records.length} private ${records.length === 1 ? 'errand' : 'errands'}`;
    get('download-hint').textContent = `Includes ${records.length - visible.length} hidden by this view and ${stopped} stopped. Anyone with the file can read the notes, updates, saved drafts, personal credit reports and resolution reports.`;
    for (const card of errands.querySelectorAll('article')) {
      card.hidden = !ids.has(card.id);
      const snippet = updateMatches.get(card.id.slice('errand-'.length));
      const label = card.querySelector('[data-update-match]');
      label.hidden = !snippet;
      label.textContent = snippet ? `Matched in an update · ${snippet}` : '';
    }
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
    filters.hidden = !records.length;
    results.textContent = filtered
      ? `Showing ${visible.length} of ${records.length} ${records.length === 1 ? 'errand' : 'errands'}${searchError}`
      : '';
  }

  function searchUpdates() {
    const version = ++searchVersion;
    clearTimeout(searchTimer);
    const query = search.value.trim();
    if (query !== searchedQuery) updateMatches.clear();
    searchedQuery = query;
    searchError = '';
    render();
    if (!query || !enabled) return;
    searchTimer = setTimeout(async () => {
      try {
        const { matches } = await request('/api/private/search-updates', { method: 'POST', body: { query } });
        if (version !== searchVersion) return;
        updateMatches = new Map(matches.map(({ id, snippet }) => [id, snippet]));
      } catch {
        if (version !== searchVersion) return;
        searchError = '. Saved updates could not be searched.';
      }
      render();
    }, 120);
  }

  function show(viewName) {
    search.value = '';
    view.value = viewName;
    searchUpdates();
  }

  search.addEventListener('input', searchUpdates);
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
      if (enabled) searchUpdates();
      else empty.hidden = true;
    },
    refreshSearch() {
      if (search.value.trim()) searchUpdates();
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

const searchTerms = value => value.normalize('NFC').toLocaleLowerCase('en-IN');
export const privateSearchWords = query => searchTerms(query.trim()).split(/\s+/u).filter(Boolean);

export function matchedUpdateSnippet(words, original, update) {
  const note = searchTerms(original);
  const needed = words.filter(word => !note.includes(word));
  const text = searchTerms(update);
  if (!needed.length || !needed.every(word => text.includes(word))) return null;
  const start = Math.max(0, text.indexOf(needed[0]) - 36);
  const end = Math.min(update.length, start + 120);
  return (start ? '…' : '') + update.slice(start, end) + (end < update.length ? '…' : '');
}

export function privateDueState(record, today) {
  if (record.status !== 'open' || typeof record.checkDate !== 'string' || !record.checkDate) return null;
  if (record.checkDate === today) return 'today';
  return record.checkDate < today ? 'overdue' : null;
}

export function privatePortfolio(records, { today, view = 'all', query = '', updateMatches }) {
  const words = privateSearchWords(query);
  const attention = { today: 0, overdue: 0, unscheduled: 0 };
  const visible = records.filter(record => {
    const due = privateDueState(record, today);
    const unscheduled = record.status === 'open' && !record.checkDate;
    if (due) attention[due]++;
    if (unscheduled) attention.unscheduled++;
    const matchesView = view === 'due' ? Boolean(due)
      : view === 'unscheduled' ? unscheduled
      : view === 'all' || record.status === view;
    if (!matchesView) return false;
    if (!words.length) return true;
    const text = searchTerms([record.goal, record.note].filter(Boolean).join(' '));
    return words.every(word => text.includes(word)) || updateMatches?.has(record.id);
  });
  return { visible, attention };
}

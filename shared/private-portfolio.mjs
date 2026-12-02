const searchTerms = value => value.normalize('NFC').toLocaleLowerCase('en-IN');

export function privateDueState(record, today) {
  if (record.status !== 'open' || typeof record.checkDate !== 'string' || !record.checkDate) return null;
  if (record.checkDate === today) return 'today';
  return record.checkDate < today ? 'overdue' : null;
}

export function privatePortfolio(records, { today, view = 'all', query = '' }) {
  const words = searchTerms(query.trim()).split(/\s+/u).filter(Boolean);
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
    return words.every(word => text.includes(word));
  });
  return { visible, attention };
}

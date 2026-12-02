import assert from 'node:assert/strict';
import test from 'node:test';
import { privateDueState, privatePortfolio } from '../shared/private-portfolio.mjs';

const today = '2026-12-02';
const errands = [
  { id: 'a', status: 'open', checkDate: today, goal: 'Check refund', note: 'Cafe\u0301 return' },
  { id: 'b', status: 'open', checkDate: '2026-11-29', goal: 'Check the form' },
  { id: 'c', status: 'open', checkDate: '2026-12-03', goal: 'Collect a receipt' },
  { id: 'd', status: 'open', checkDate: null, goal: 'Renew a membership' },
  { id: 'e', status: 'resolved', checkDate: '2026-11-30', goal: 'Refund recovered' },
  { id: 'f', status: 'stopped', goal: 'Follow a visit' },
  { id: 'g', status: 'resolved', checkDate: null, goal: 'File a receipt' }
];

test('a personal check becomes due without changing the errand or including closed records', () => {
  assert.equal(privateDueState(errands[0], today), 'today');
  assert.equal(privateDueState(errands[1], today), 'overdue');
  for (const record of errands.slice(2)) assert.equal(privateDueState(record, today), null);
  const { visible, attention } = privatePortfolio(errands, { today, view: 'due' });
  assert.deepEqual(visible.map(record => record.id), ['a', 'b']);
  assert.deepEqual(attention, { today: 1, overdue: 1, unscheduled: 1 });
});

test('the missing-date view includes only open errands without a check date', () => {
  const { visible, attention } = privatePortfolio(errands, { today, view: 'unscheduled' });
  assert.deepEqual(visible.map(record => record.id), ['d']);
  assert.equal(attention.unscheduled, 1);
  assert.deepEqual(privatePortfolio(errands, { today, view: 'unscheduled', query: 'receipt' }).visible, []);
});

test('search matches normalized terms across the saved note and goal within the chosen view', () => {
  assert.deepEqual(privatePortfolio(errands, { today, query: '  CAFÉ  REFUND ' }).visible.map(({ id }) => id), ['a']);
  assert.deepEqual(privatePortfolio(errands, { today, view: 'resolved', query: 'refund' }).visible.map(({ id }) => id), ['e']);
  assert.deepEqual(privatePortfolio(errands, { today, view: 'open', query: 'receipt form' }).visible, []);
  assert.deepEqual(privatePortfolio(errands, { today, view: 'stopped' }).visible.map(({ id }) => id), ['f']);
  assert.deepEqual(privatePortfolio(errands, { today, query: 'unknown' }).attention, { today: 1, overdue: 1, unscheduled: 1 });
});

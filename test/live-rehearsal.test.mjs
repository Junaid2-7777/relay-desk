import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { comparePlanners } from '../scripts/compare-planners.mjs';

test('a live rehearsal adds an n8n arm and counts fallback separately from the provider outcome', async () => {
  const suite = JSON.parse(await readFile(new URL('../fixtures/planner-rehearsal.json', import.meta.url)));
  const [refund] = suite.cases;
  const planner = {
    mode: 'n8n',
    async propose({ note }) {
      assert.equal(note, refund.note);
      throw new Error('Synthetic provider outage');
    }
  };
  const result = await comparePlanners({ ...suite, cases: [refund] }, { livePlanner: planner });
  const { arms } = result.cases[0];
  assert.deepEqual(Object.keys(arms), ['fixed-rule', 'recorded-response', 'n8n']);
  assert.equal(arms.n8n.interpretation.plannerStatus, 'fallback');
  assert.equal(arms.n8n.interpretation.passed, false);
  assert.equal(arms.n8n.outcomePassed, true);
  assert.equal(result.summary.n8n.interpretationPasses, 0);
  assert.equal(result.summary.n8n.outcomePasses, 1);
});

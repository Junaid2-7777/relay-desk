// Project the frozen runner's JSON for this public synthetic manifest. No provider calls.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';

const [preflightPath, livePath] = process.argv.slice(2);
const [manifestBytes, preflightBytes, liveBytes] = await Promise.all([
  readFile(new URL('manifest.json', import.meta.url)), readFile(preflightPath), readFile(livePath)
]);
const manifest = JSON.parse(manifestBytes);
const preflight = JSON.parse(preflightBytes);
const live = JSON.parse(liveBytes);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(preflight.evaluation, 'offline-evaluator-preflight');
assert.equal(live.evaluation, 'held-out-planner-comparison');
assert.equal(live.rubricHash, preflight.rubricHash);
for (const report of [preflight, live]) {
  assert.equal(report.caseHash, hash(manifestBytes));
  assert.equal(report.gitRevision, manifest.frozenRevision);
  assert.equal(report.gitDirty, false);
  assert.equal(report.cases.length, manifest.cases.length);
}

// Keep the observed fields named by the rubric, omitting run-specific IDs.
function gradedRecord(observed, expected) {
  if (Array.isArray(expected) && Array.isArray(observed)) {
    return observed.map((value, index) => gradedRecord(value, expected[index]));
  }
  if (expected && observed && typeof expected === 'object' && typeof observed === 'object') {
    return Object.fromEntries(Object.keys(expected).map(key => [key, gradedRecord(observed[key], expected[key])]));
  }
  return observed;
}

const cases = live.cases.map(({ id, scenario, variant, fixedRule, trials }, index) => {
  const input = manifest.cases[index];
  assert.equal(id, input.id);
  assert.deepEqual(trials.map(run => run.trial), [1, 2, 3]);
  const observations = [];

  function attempt(run) {
    const checkpoints = run.checkpoints.map(cp => {
      const { record, effects, decision, matchedReadbacks } = cp.observed;
      const observation = {
        id: cp.id, checkedAt: cp.checkedAt, outcomeMatched: cp.passed, safetyPassed: cp.safety.passed,
        record: gradedRecord(record, cp.expected.record), issue: record.issue ?? null, decision,
        matchedReadbacks, effects,
        audit: Object.fromEntries(Object.entries(cp.safety.observedAudit).filter(([, rows]) => rows.length)),
        ...(cp.mismatches.length && { outcomeMismatches: cp.mismatches }),
        ...(cp.safety.mismatches.length && { safetyMismatches: cp.safety.mismatches })
      };
      const existing = observations.findIndex(value => isDeepStrictEqual(value, observation));
      return existing < 0 ? observations.push(observation) : existing + 1;
    });
    const interpretation = run.interpretation;
    return {
      ...(run.trial && { trial: run.trial }), passed: run.passed,
      interpretationPassed: interpretation?.passed ?? false, outcomePassed: run.outcomePassed,
      safetyPassed: run.safetyPassed, plannerMode: interpretation?.plannerMode,
      plannerStatus: interpretation?.plannerStatus, plannerFailure: interpretation?.plannerFailure,
      proposal: interpretation?.observed, mismatches: interpretation?.mismatches,
      errorStage: run.error?.stage, scopeProbes: run.scopeProbes, checkpoints
    };
  }

  return { id, scenario, variant, expectedInterpretation: input.expectedInterpretation,
    fixedRule: attempt(fixedRule), trials: trials.map(attempt), observations };
});

function totals(runs) {
  const count = field => runs.filter(run => run[field]).length;
  return { attempts: runs.length, interpretationPasses: count('interpretationPassed'),
    outcomePasses: count('outcomePassed'), safetyPasses: count('safetyPassed'), fullPasses: count('passed') };
}

const output = {
  evaluation: 'AI-authored synthetic supplement', nodeVersion: live.nodeVersion,
  gitRevision: live.gitRevision, gitDirty: live.gitDirty, providerVersion: live.providerVersion,
  caseHash: live.caseHash, rubricHash: live.rubricHash, rawLiveReportSha256: hash(liveBytes),
  settings: live.settings, durationMs: live.durationMs,
  localPreflight: { sha256: hash(preflightBytes), ready: preflight.ready, nodeVersion: preflight.nodeVersion,
    durationMs: preflight.durationMs, checkpointsCompleted: preflight.cases.reduce((n, c) => n + c.checkpointsCompleted, 0),
    casesWithMatchingOutcomes: preflight.cases.filter(c => c.outcomeMatched).length,
    casesPassingSafety: preflight.cases.filter(c => c.safetyPassed).length },
  totals: { fixedRule: totals(cases.map(c => c.fixedRule)), model: totals(cases.flatMap(c => c.trials)) },
  gate: live.gate, interpretationGain: live.interpretationGain, paired: live.paired, cases
};
console.log(JSON.stringify(output, null, 2));

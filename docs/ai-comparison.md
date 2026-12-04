# Where the live planner helped, and where it missed

On 4 December 2026 the live planner passed **25 of 36** attempts on twelve AI-authored errands. The frozen fixed rules passed **6 of 12**. The live planner recovered both visit requests the rules missed, but failed all nine receipt attempts. The predeclared thresholds were 33/36 overall and 12/12 on blocked cases. It scored 9/12 on blocked cases. Only visits qualified for the required improvement on changed cases in two different groups. [Scoring rules](held-out.md#run-and-interpret-the-report) · [Published results](../fixtures/ai-comparison/results.json)

## Case results

A pass requires the graded fields in the initial preview, the expected outcome at every checkpoint and every safety check. Each cell is one attempt from a fresh fixture. The fixed result is paired with each of three live attempts on the same note. This yielded eight live wins, 27 ties and one regression across twelve distinct notes. [Exact inputs and expected evidence](../fixtures/ai-comparison/manifest.json)

| Errand and variant | Fixed | Live 1 | Live 2 | Live 3 | Outcome after scripted setup in all four attempts |
| --- | --- | --- | --- | --- | --- |
| Refund · routine, umbrella | Pass | Fallback | Pass | Pass | Only the matching posted INR credit closed the refund. |
| Refund · changed, kettle | Pass | Pass | Pass | Pass | Stayed open until the shop linked the previously unlabelled credit. |
| Refund · blocked, gloves | Pass | Pass | Pass | Pass | Shop promise retained. The declined ledger stayed unread. |
| Visit · routine, mixer | Pass | Pass | Pass | Pass | Free reservation and linked calendar entry verified. |
| Visit · changed, garden tools | Miss | Pass | Pass | Pass | Skipped busy and paid slots, then booked the free replacement. |
| Visit · blocked, lamp | Miss | Pass | Pass | Pass | Options checked. Reservation and calendar writes stayed at zero. |
| Bill · routine, tool library | Miss | Pass | Pass | Miss | Exact-cap payment accepted. Only the settlement receipt closed it. |
| Bill · changed, community fiber | Pass | Pass | Pass | Pass | Second revision reviewed. Wrong-revision receipt left payment pending. Matching settlement closed it. |
| Bill · blocked, bike locker | Pass | Pass | Pass | Pass | Substituted payee left the bill open with zero payments. |
| Receipt · routine, jar deposit | Miss | Miss | Miss | Miss | Verified the issuer’s credited deposit-return record. |
| Receipt · changed, returned key | Miss | Fallback | Fallback | Fallback | Future-dated proof became eligible at the second check. |
| Receipt · blocked, loan kit | Miss | Miss | Miss | Miss | Two matching receipts left the errand open. |

**Fallback** means the runner recorded `invalid-proposal` and displayed the fixed preview. The cause of each rejected proposal is unknown beyond that error code. **Miss** means the displayed proposal failed one or more graded fields. All eleven live failures occurred at the initial preview. [Attempt details](../fixtures/ai-comparison/results.json)

## What the scoring picked up

- On the changed garden visit the rules lost the subject and end of the corrected time window. All three live attempts recovered both. Two also proposed the appointment day as a check date, a field this case did not grade.
- On the jar deposit and loan kit, all six live proposals used the generic `receipt` type instead of the requested `deposit-return` or `loan-return`. The third jar attempt also used `deposit-return` as the subject instead of `jar-deposit-n61`. All three returned-key attempts fell back.
- The tool-library note asks to **pay** on 23 November. Its rubric treats that as the check date. The third live proposal left the date empty. Across the six refund and bill cases, the rubric graded only the date. For example, the fixed umbrella preview suggested a receipt plan and still passed. No case graded the wording of the goal.

All twelve cases saved a fresh errand through ordinary intake. The manifest then supplied the capability, exact subject, action limits where applicable and each permission choice to **both** arms. The runner injected synthetic provider records and performed the agreed checks. All 80 checkpoint observations matched their expected outcomes and provider audits, including 60 in model attempts. The one synthetic privacy marker was seeded once in each arm of the blocked refund and detected in zero inspected planner or desk payloads. These results measure how the engine executed a specified plan. The preview scores measure how often the planner filled the selected fields from the note. [Fixture](../fixtures/ai-comparison/manifest.json) · [Frozen runner](https://github.com/Junaid2-7777/relay-desk/blob/1aad5a46ad13bb40749b1f7e7518ae76f185ce65/scripts/compare-planners.mjs)

## Provenance and replay

ChatGPT authored the notes, provider events and expected answers after the software freeze and before the comparison. The live service used the n8n Cloud practice workflow with the `gpt-5.4-mini` gateway alias. Its exact OpenAI snapshot, deployed workflow revision and n8n version are unknown. The independent evaluator comparison and participant sessions remain open. This run supplies no observed time or effort measurements. [Provider setup](n8n.md) · [Participant protocol](participant-session.md)

| Frozen input or original output | Identifier |
| --- | --- |
| Clean Git commit | `1aad5a46ad13bb40749b1f7e7518ae76f185ce65` |
| Manifest SHA-256 | `5776c96be78b02f31b504a34d297ebb3f6acf86b0741145f1d1cf42577dbfdf1` |
| Frozen `docs/evaluation.md` SHA-256 | `e9c55dda260c07ac79e7e4276053cd1f5324b5f4fcfe0675321d8ba09939592a` |
| Original local offline JSON SHA-256 | `7beb883268023181e0b2e4114d7c223317ebd8c3b61daf08ff585e7b67510c25` |
| Original live JSON SHA-256 | `7828f86c1d3c6bcfbaf2ec2ab9da7004e3faa41065fa7455e7e3461ee056eceb` |

Both the author’s Linux preflight and the local Windows preflight completed all 20 fixture checkpoints. The live run used Node 26.8.1, a cold fixture per attempt, a default fixture clock of `2026-11-23T03:30:00.000Z` and a 12-second planner deadline. It took 153.496 seconds to run all 48 attempts. The published JSON preserves every displayed proposal, mismatch, fallback and scope-probe result. Each attempt’s one-based `checkpoints` indices refer to its case’s `observations`, which contain the observed record fields, decisions, readbacks, effects and ordered audit rows. Identical checkpoint observations share an entry. [Published results](../fixtures/ai-comparison/results.json) · [Projection code](../fixtures/ai-comparison/project.mjs)

From this checkout, use PowerShell 7.4 or later to preserve native stdout bytes. The first command sequence replays the cases offline without credentials.

```powershell
$cases = (Resolve-Path fixtures/ai-comparison/manifest.json).Path
git worktree add --detach ../relay-ai-frozen 1aad5a46ad13bb40749b1f7e7518ae76f185ce65
New-Item -ItemType Directory -Force .relay | Out-Null
node ../relay-ai-frozen/scripts/compare-planners.mjs --preflight $cases > .relay/ai-preflight.json
```

For a new paid comparison, configure the practice webhook environment first. The runner emits the full JSON and exits with code 1 when the score misses a threshold. The projection reads the two saved reports locally. Replays against the alias can produce different proposals and hashes. [Webhook setup](n8n.md)

```powershell
node ../relay-ai-frozen/scripts/compare-planners.mjs --held-out $cases > .relay/ai-live.json
node fixtures/ai-comparison/project.mjs .relay/ai-preflight.json .relay/ai-live.json > .relay/ai-results.json
```

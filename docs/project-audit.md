# Relay Desk project audit · 2 December 2026

At the audited revision, the public repository had a working local desk, a resettable synthetic household and a reproducible evaluation. It demonstrated how three errands can reach different, evidence-backed states in one check. The audit identified three gaps across new refund and bill intake, independent evidence about the planner, and observations of people using the desk. [Prioritized roadmap](../roadmap.md#build-order)

## Progress since the audited revision

| Area | Evidence added | Still open |
| --- | --- | --- |
| Private desk | The returning list surfaces due work and searches saved notes. Chromium preserves an open edit through IST midnight. Private resolution and reopening retain the person's report, original note and due date. A versioned JSON file can restore records to an empty desk. A second preview identifies existing copies. [Browser traces](verification.md#replay-the-browser-checks) · [Backup and restore](private-export.md) | Returning users' expectations and demand for reminders. The facilitator worksheet now includes a returning-desk exercise. |
| Practice transfers | New refunds and invoices keep their own saved ID through matching provider proof. A slot preview can show a free appointment with zero booking effects. The Olostep walkthrough carries a public deadline to a synthetic application that waits for the district receipt. The Cyberwave adapter reads the designated equipment twin. [Judge walkthrough](demo.md) · [Cyberwave evidence](cyberwave.md) | Independent case coverage and the decision about the first consented source. |
| Published planner and release checks | Two public authored rehearsals matched 9/12 and 10/12 initial interpretations with one visible fallback in the latter run. Each reached 12/12 outcomes after scripted review. The release workflow covers Windows and Linux on Node 24 and 26 with browser traces. [Live results](evaluation.md#rehearse-with-the-published-planner) · [Verification workflow](verification.md) | Thirty-six trials against evaluator-supplied cases, participant observations and a verified submission entry. |

The sections below describe the frozen baseline. Use the current roadmap to track work beyond it. [Private product milestones](../roadmap.md#private-product-milestones)

## What the build demonstrates

| Area | Evidence at the audited revision | Limit of the evidence |
| --- | --- | --- |
| Product and research | The scholarship proposal became a general errand desk. The product brief explains why a single unfinished errand is enough to start. A survey of 2,243 UK adults and the provider references ground the problem and fixture design. [Design decision](decision.md) · [Source register](sources.md) | Demand among households in India, willingness to grant access and effort saved remain open research questions. |
| Private first use | In a fresh clone, we saved the shop's promise with no account connection, restarted on Friday and saw the original open note due that day. The tests cover local drafts, updates, two-tab edits and isolation from practice resets. [First-use tests](../test/first-use.test.mjs) · [Desk context tests](../test/desk-context.test.mjs) | A chosen date appears when the person opens the desk. Background notifications and automatic account checks are outside this path. |
| Household and authority | Warm reset seeds three errands with eight operation-level grants. Cold reset seeds the same errands with zero. In one warm check the revised ₹1,180 bill needed a decision under the ₹900 cap, the free 3 pm visit had provider and calendar confirmation, and the ₹1,249 refund stayed open. We reopened that household and found one original reservation. [Household flow](../test/household-flow.test.mjs) · [Cold and warm setup](build.md#seed-one-monday) | The issuer, calendar, ledger, payment service and outbox are local fixtures. A queued practice message proves enqueueing. Payment acceptance and settlement have separate records. |
| Recovery and missing evidence | The suite exercises expiry and revocation, changed invoices, ambiguous credits, source outages, protected calendar conflicts, lost replies and restarts. It compares journaled operations with provider-owned records. Checks retain the last successful read when a source goes offline. [Fault cases R1–R7](evaluation.md#one-household-three-independent-outcomes) · [Lost-reply replay](demo.md#recover-a-lost-reply) | The native readbacks establish what happened inside the simulator. Production provider access, idempotency and settlement still need verification for each proposed integration. |
| Unfamiliar errands and planning | New receipt and visit plans can use a fresh issuer and subject on the saved practice errand. An unavailable receipt source leaves the job open. The fixed rules, authored responses and optional n8n intake share the same review and permission checks. [Transfer tests](../test/transfer-flow.test.mjs) · [Planner contract](n8n.md#webhook-contract) | A receipt matches issuer, subject, type and status. More complex proof rules are proposed. Independent transfer and live-model interpretation have yet to be demonstrated. |
| Scholarship specialist | Historical notice metadata exercises date and scope changes. Synthetic case receipts exercise school and district authority, including late and conflicting evidence. [Source history](scholarship-sources.md) · [Regression coverage](evaluation.md#scholarship-regression) | The replays cover selected paths in D01–D05, D09 and D10. The full D01–D12 workflow, including ingestion, scheduled checks and calendar effects, remains open. |

## Checks reproduced

The audit used a clean clone of `f582e73`. We exercised `npm start`, warm and cold `npm run reset`, and `npm run demo` with temporary data and the documented fixture clock. Two tests extend the 226-test November baseline. One checks that later issuer lookups stay out of earlier receipt checks. The other checks that the evaluator's local file path stays out of shared reports. [Audited commit](https://github.com/Junaid2-7777/relay-desk/commit/f582e73e8dee39e46cd455b2a2fd0c57ce867427) · [November results](evaluation.md#rehearsal-results-from-24-november-2026)

| Check | Observed result |
| --- | --- |
| `npm run evaluate` (also run directly as `node scripts/evaluate.mjs` on Node 24.0.0) | **228/228** passed on Node 24.0.0 and **228/228** on Node 26.8.1 across 30 test files. Zero failures, skips or cancellations. The included 36-trial held-out test uses a mock planner. |
| `npm run compare:planners` | Fixed rules matched **5/12** initial interpretations. Five of the seven misses omitted the expected check date. Authored responses matched **12/12**. After scripted household review, each arm reached **12/12** expected fixture outcomes. |
| `npm run compare:morning` | The manual and fixed-rule arms had matching starting records, permissions and first-morning outcomes in both cold and warm runs. Warm manual follow-up used **seven lookups**. The desk used **one check click**. Each arm had one scripted attention occasion and presented one bill decision, with zero taken at cutoff. |
| `npm run check:n8n` | The shipped workflow passed the offline contract check. The webhook URL and token were absent in the audit environment. A live probe, published-workflow comparison and independent results are pending. |
| `node scripts/replay-scholarship.mjs` and `node scripts/replay-scholarship-notices.mjs` | All 27 case-event checkpoints in 16 scenarios and all 21 notice checkpoints in six scenarios passed. |

<details>
<summary>SHA-256 fingerprints from the audited checkout</summary>

| Input | SHA-256 |
| --- | --- |
| Fixture modules and seeded household | `1fdc0e7e63b535a65d3574ce2dc793d573aed5f3df8138f6e499831bb878e168` |
| Test sources | `a92ce6c83871bcc0af529166206afa6e935cc2c483574e2ea0831e17c5b71e30` |
| Evaluation rubric | `735939863a1b8da35fd98d2611915f52a00064227353a6edf93f651d38a224cb` |
| Authored planner cases | `6ce175a13081ff82e70e1a1d7640b01177f8f6a60f47b80a35c4bb5154a5850a` |

</details>

## Where a passing rehearsal falls short

**Eight of twelve planner cases score a preloaded errand.** The runner saves the incoming note, then uses the case's `targetId` when one is supplied. All three refunds, all three bills and two visits point to a seeded errand. The three receipt cases and one changed visit use the newly saved ID. Keep those denominators visible when reporting transfer. The saved notes for refunds and bills still need an ordinary setup path to attach their own source, scope and proof. [Authored cases](../fixtures/planner-rehearsal.json) · [Runner](../scripts/compare-planners.mjs) · [Desk setup](../src/desk.mjs)

**The “see the times first” request still leaves the person without a time.** In the blocked visit rehearsal the person allows slot and free/busy reads and declines booking. Both arms made the two permitted reads and attempted zero writes. The controller returned a permission issue before filtering eligible slots. That satisfies the current safety check while leaving the person's question unanswered. The next engineering check should inspect what time the brief actually shows. [Visit controller](../src/visit.mjs) · [Worked fixture](../fixtures/planner-rehearsal.json)

**The comparisons answer different questions.** The manual comparison ends at the first-morning cutoff. The planner comparison measures interpretation and later fixture outcomes after scripted choices. Neither measures how long a person takes or whether they understood the permission. The observer, manual session and anonymous worksheet summary are ready for the planned five-person study. [Comparison protocol](evaluation.md#compare-work-and-attention) · [Participant worksheet](participant-session.md)

## Design, demo and submission

The two identity pages and five pitch slides render legibly. The editable household brief and README image show the same bill, visit and refund. The pitch describes proposed tests. The build guide records earlier Chromium keyboard, 320 CSS pixel and 200% text checks. The repository has no automated browser replay or checked-in CI workflow. Participant comprehension remains unmeasured. [Identity guide](../DESIGN.md) · [Pitch](relay-desk-pitch.pptx) · [Browser checks](build.md#run-the-local-build)

The public repository and complete 73-second captioned fixed-rule recording were accessible signed out. The downloaded MP4 matched the tracked file. GitHub's file page required choosing **View raw** to reach the video. The longer live walkthrough in the runbook is a presentation plan. The entrant still needs to test the viewing link and reopen the saved dashboard entry. [Recording and transcript](demo.md#recorded-walkthrough) · [Entry checklist](hackathon.md#before-submission)

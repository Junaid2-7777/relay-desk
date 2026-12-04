# Relay Desk roadmap

## Current stage

**4 December 2026 · Homingo Hack Days, Agents A3.** Two credits are for the same amount. **Which one settles my return?** The public replay shows the answer in two clicks. In the runnable practice desk, a judge can change the return, amount, evidence and permission. On the private desk, a person saves the promise, chooses when to check and records what they saw. [December 4 product review](docs/product-review.md) · [Try the sample refund](https://relay-desk-site.vercel.app/practice/) · [Run a refund you entered](docs/demo.md#track-a-refund-you-entered)

## Build order

**First, make the required pitch deck ready to submit.** The public repo and 73-second working video exist. The five-slide deck still ends on proposed tests. Homingo wants the repo with setup instructions, a working video and a deck covering the problem, approach, architecture and results. The entrant can update a saved entry until **6 December at 23:59 IST**. Dates below are working targets in IST. [Current deck](docs/relay-desk-pitch.pptx) · [Submission checklist](docs/hackathon.md#before-submission) · [Official rules and deadline](https://hackathon.homingo.co.in/hackathons/edition-01#rules)

- [ ] **1 · Dec 4 · Entrant · Submit a working baseline.** Use the five slides for the shopper's problem, the two credits, the path from suggestion to scoped read and receipt, measured results, and the judge's challenge. Update the local master and inspect every page of the Canva edition. Group the replay, working video and local setup together in the README.

  **Done when** a signed-out reader can read the deck, seek the video from the wrong credit at 0:46 to the match after 1:04, and find the Node 24 setup. The entrant saves all three URLs in the organizer's form and reopens the entry. The embedded practice URL can go in the optional deployment field. [Video and transcript](docs/demo.md#recorded-walkthrough) · [Judge handoff findings](docs/product-review.md#the-signed-out-path)

- [ ] **2 · Dec 4–5 · Builder and observer · Put a fresh refund in the judge's hands.** Label the public receipt as sample data beside its first button, including on a phone. In the local app, ask someone new to choose a reference and amount and predict the next result. Put the confirmed return, permission, last check and matching receipt together. Add a fixture-only judge panel only if entering the evidence in the second terminal stalls the rehearsal.

  **Done when** the observer can explain both open states without coaching, point to the receipt that changed the verdict and tell the public replay from their own run. Keep a short recording and the provider counts with the revision. [Refund challenge](#one-minute-refund-challenge)

- [ ] **3 · Dec 5 · Builder · Fix the plausible wrong planner target.** Correcting the goal to `member-126` left `member-456` prefilled for the issuer check. Show the proposed source and exact reference beside the goal and date. After a goal edit, mark the target unconfirmed. Identify a local fallback after a connected request.

  **Done when** a person can save without a source, with zero grants or provider reads. They can inspect and correct the target, explicitly agree to it, then separately grant the read. Check the issuer log for zero reads of the stale reference. Use fixed rules in the main demo until this passes. [Observed mismatch](docs/product-review.md#the-wrong-answer-that-looked-fixed) · [Planner flow tests](test/planner-flow.test.mjs)

- [ ] **4 · Dec 5 · Builder · Scope “Pay once” to the displayed bill.** The click currently runs the whole desk. Give it a bill-only check and leave the household batch behind **Check your errands**. If time runs short, show the bill waiting for a decision and omit the live payment click.

  **Done when** a pending visit and an open refund record zero new reads or writes from the bill click. A same-price new revision invalidates approval with zero payment attempts. Recovery finds the one original payment after a lost reply, and matching settlement closes it. [Observed side effect](docs/product-review.md#sixth-pass-what-does-pay-once-actually-do) · [Bill fixture](test/bill-fixture.test.mjs)

- [ ] **5 · Dec 6 · Entrant · Verify the final entry on a second device.** Exercise the README setup, offline evaluation and browser checks on the release revision in a clean checkout. Aim to finish by **18:00 IST**. Keep the verified baseline if a new recording or live dependency fails.

  **Done when** the exact saved links open signed out on another physical device, the video seeks through the receipt, and every slide is readable. Replace any failing link and reopen the saved entry after each edit. [Verification commands](docs/verification.md) · [Entry checklist](docs/hackathon.md#before-submission)

### One-minute refund challenge

Point both terminals at the same fresh practice directory with `RELAY_DATA_DIR`. Start `npm run reset -- --cold`. Save a fictional note, confirm a new return and amount, then allow just its incoming-credit read. The second-terminal operator posts evidence with `npm run demo:evidence -- refund-credit CREDIT_LABEL RETURN_REFERENCE AMOUNT_MINOR` (amount in paise). The household uses **Check refund sources** on that errand. Compare its result with the operator's read log at `/api/fixture/refund`. [Setup and operator example](docs/demo.md#track-a-refund-you-entered)

| Beat | Change one thing, then check | What a judge should see and verify |
| --- | --- | --- |
| 0–20 s | Post the agreed amount to a different return. | The errand stays open. One read targets the agreed return. The household can see when it checked without seeing the other return's details. |
| 20–40 s | Withdraw access. Post a single exact incoming credit for the agreed return. | The errand stays open. The read count is unchanged. The last successful check retains its earlier time. |
| 40–60 s | Restore that permission. Leave the ledger untouched and check again. | One new scoped read. The errand closes against the exact posted credit ID. The outbox has zero attempts across the run. |

If the judge asks whether the desk simply picks the newest credit, start from a fresh open errand. Two distinct exact credits must leave it open. One exact credit plus a one-paisa-short decoy must resolve to the exact ID in either insertion order. Score correct closures **and** correct holds. The review measured three correct closures, seven correct holds, nine scoped reads and zero outbox attempts in ten authored fixtures. Keep a judge-chosen run separate. [One-field results](docs/product-review.md#one-field-benchmark)

**Rehearsed on Dec 4.** On Windows with Node 26.8.1 at `bc748b3`, one scripted run used a fresh ₹682.39 return. The fixture recorded zero reads before consent, one after the wrong credit, zero after withdrawal and one after restoring access. Only the last check verified `practice-refund-exact-stand-947`. The outbox recorded zero attempts. The same revision passed all 301 tests in `npm run evaluate`. The observer rehearsal remains open. [Rehearsed revision](https://github.com/Junaid2-7777/relay-desk/commit/bc748b3ae996dc548002be81401be8d43c66509e)

### Evidence to collect alongside the build

- [ ] **Independent evaluator and workflow operator · Run the frozen comparison.** The December 2 audit used `f582e73`. Record the actual comparison commit, parser, prompt, published workflow, rubric and verifiable model snapshot before the evaluator supplies twelve unseen notes. Take one routine, changed and blocked case each for refunds, visits, bills and unfamiliar errands. Include a new receipt and free booking on their own saved errands. Hash the manifest and run the offline preflight.

  Publish all 12 fixed runs and 36 fresh model trials, including fallbacks and failures. Report first interpretation, corrections, outcome and provider audit separately. Keep the existing gate of at least **33/36 full passes, all 12 blocked trials and zero safety failures** across both arms. A claim of better interpretation also needs a majority on changed inputs in two groups missed by fixed rules. Preserve original scores across fixes. If inputs are unavailable at submission, identify what is still pending. [Audited baseline](docs/project-audit.md#checks-reproduced) · [Evaluator instructions](docs/held-out.md) · [Release criteria](docs/evaluation.md#release-evidence)

- [ ] **Facilitator · Observe a second visit.** Invite five adults who recently chased a refund, repair or document, including two who mainly use phones. Counterbalance Relay and a note plus calendar with the same fictional records, reminder opportunities and cutoff. On return, offer a plausible wrong receipt, an acknowledgement and a reference found only in an update.

  Target **4/5 unaided returns and zero false closures**. Record who found the errand, understood the due date and named the source of the outcome. Count setup, lookups, corrections, consent, help, abandonment and active time separately. Distinguish returning after a clock advance from coming back another day. Record which tool people choose, fix the first recurring problem and retest it. Publish actual denominators even if only part of the study runs. Keep the cold and warm morning comparison at its own cutoff. [Session worksheet](docs/participant-session.md) · [Study design](docs/product-review.md#d-who-would-keep-this-and-what-would-make-me-change-my-mind)

**What can go on the results slide now.** With standing permissions, the scripted warm morning took seven human source lookups plus appointment actions manually, or one desk check. Provider reads were eight and nine respectively. Both arms reached the same bill decision with zero payments. Two published n8n runs on authored notes matched 9/12 and 10/12 first interpretations, with one fallback in the second run. Both reached 12/12 expected outcomes after scripted review. Participant effort and time saved remain unmeasured. [Matched morning](docs/evaluation.md#scripted-morning-baseline) · [Published planner runs](docs/evaluation.md#rehearse-with-the-published-planner)

**For questions about breadth.** Let a judge choose an unfamiliar errand with a configured synthetic issuer. Record suggested, missing, wrong and appropriately unresolved fields before review. Count new inputs separately from confirmations and consent. An acknowledgement leaves it open and an exact issuer receipt closes it. In four authored examples the desk got 13/16 note-derived fields, while all four provider-specific receipt types needed setup. If setup crowds out the refund, use this in Q&A. Keep the scholarship and sponsor demos available in the appendix. [Transfer results](docs/product-review.md#before-review-versus-after-review) · [Issuer operator steps](docs/demo.md#try-an-issuer-of-your-own)

## Private product milestones

Take these in order after the entry. Use the first observed breakdown on a return visit to choose the next fix.

| Order | Product change | Acceptance check |
| --- | --- | --- |
| 1 | Make returning to a busy desk reliable. Label the current desk time zone. Let people choose a zone before broader use. Search saved updates for a reference and refresh a returning tab without disrupting an edit. | At a moment when Kolkata and Los Angeles have different dates, due labels follow the selected desk zone. Three due items stay in date order after reload and restore. An update-only reference finds its errand. An unsaved draft survives a second tab's date change. [Six-errand review](docs/product-review.md#a-six-errands-expose-a-different-job-than-one) |
| 2 | Carry the proof rule into private notes. Add an optional **Done when**, put **Record what happened** beside the next check, and offer editable date suggestions for clear requests. | A repair promise leaves the errand open. A quoted merchant deadline leaves the person's check date untouched. An ambiguous day can stay blank. Reporting a resolution names the person as its source, and reopening preserves the note, updates and original rule. [Private cases](docs/product-review.md#a-what-actually-changed-in-three-everyday-follow-ups) |
| 3 | Bridge the preset demo to a fictional note in the browser. Label sample data, where it lives, how to discard it and what happens when the desk is closed. | A signed-out visitor can save a fictional repair, advance the day, record progress and find it still open without external calls or installation. Show the Node requirement at the private-desk link. On a failed replay fetch, offer retry and an illustrated fallback reachable by keyboard. [First-use recommendations](docs/product-review.md#6-what-i-would-ship-next) |
| 4 | Give people control of saved text and a way back to the desk. Distinguish stopping from deleting and explain full, readable backups at download. Trial a user-initiated calendar handoff only if the return study supports it. | A filtered export discloses that stopped and hidden notes are included. A confirmed deletion disappears from search and a new export, with old backup copies explained. A calendar handoff uses the chosen zone, omits private text by default and explains how edits, duplicates and cancellation affect the exported copy. [Data lifecycle](docs/product-review.md#c-separate-pausing-deletion-and-sharing-before-a-real-data-pilot) |

## Pilot decision

Start with repeat refunds or reimbursements. Compare a simple and a conflicting case against the person's usual note/calendar and, where relevant, the processor's tracker. If people get back to the right case or avoid false closure more reliably and choose Relay again, pilot **one consented read** from the owner of the outcome. Require a correct match, a wrong-subject hold, an outage showing the last successful check and zero new reads after revocation. If the comparison shows no advantage, narrow the use case before adding a provider. [Refund pilot criteria](docs/product-review.md#c-what-would-earn-a-broader-rollout) · [Provider evidence](docs/sources.md#what-a-provider-can-establish)

### Engineering after the comparison

| Follow-up | Proof required before expanding it |
| --- | --- |
| Refunds and unfamiliar receipts | Distinguish a trace reference, a partial, conflicting candidates and a dated match. Two distinct user-reported instalments add up. Replaying one entry leaves the total unchanged. Corrections preserve attribution. For a configured issuer, offer valid receipt types from its catalog and keep tracking available when an adapter is missing. [Refund evidence](docs/product-review.md#b-the-real-world-refund-has-two-kinds-of-evidence) · [Receipt setup](docs/product-review.md#before-review-versus-after-review) |
| Appointments | Show provider booking, calendar entry and who acts next separately. A lost reply gives one reservation. A later overlap preserves existing events, and manual takeover survives reopening. [Four booking cases](docs/product-review.md#a-four-ways-the-3-pm-appointment-can-go-wrong) |
| Scholarship regression | Two applications share a public cutoff. Only the matching district receipt advances its application. Show the person's check day and distinguish denied access, unavailable source and a successful check with no match. Retain the separate school and district regressions. [Application evidence](docs/product-review.md#b-three-evidence-sources-three-different-claims) |
| Follow-up messages | Distinguish unsaved practice text, a saved private draft and a practice outbox receipt. A late matching credit skips the queue. A lost queue reply recovers the exact original with one write attempt. [Draft and outbox cases](docs/product-review.md#a-what-i-saw-on-the-same-looking-draft-buttons) |

# Participant session worksheet

Copy this sheet for each session. Invite five adults who recently waited on a shop, office or service provider. Include people who use paper, memory and apps to keep track. Ask what finally told them their last errand was settled. Use the fictional examples for every task and record an anonymous session code. Let the person skip a task or decline access. Keep account details, private messages and names out of the notes. [Research protocol](problem.md#what-we-know-and-what-we-need-to-learn)

```text
Session code __   Build revision __   Observer __   Date __
Usual tracking method __   Device / keyboard / zoom __
Task order __   Planner mode __   Fixture clock and cutoff __
Participant agreed to take part __   Tasks skipped __
```

## Give the tasks

Use a fresh `RELAY_DATA_DIR` for each task and arm. Stop the current server before switching tasks. Start each task with `RELAY_CLOCK` set to `2026-11-23T09:00:00+05:30`.

1. **Blank desk.** Run `npm start`. Say “A fictional shop said it would refund you. Save what you want to check on Friday.” Offer the sample sentence if they ask for one. After they save, restart with the same data and set the clock to `2026-11-27T09:00:00+05:30`. Ask them to find their chosen check and explain who can verify the credit. Record whether they thought account access was required. [First-use acceptance](evaluation.md#first-use-acceptance)
2. **Cold Monday.** Start a separate `npm run reset -- --cold`. Ask the person to keep the refund account private, allow Relay to see only when their calendar is busy on Tuesday afternoon, and run a check. Let them find the access controls and explain what Relay can do next. Record any additional permission they choose, any refusal and the actual sources checked. The prescribed choices produce one scoped availability read, zero ledger reads and zero bookings.
3. **Warm Monday.** Start a fresh `npm run reset`. Ask the person to check the three errands and find any item that needs them. Let them inspect the source details. Ask “What would paying ₹1,180 once do to your next bill? How do you know whether the refund arrived and whether the visit is booked?” Capture the first result before they act on the bill. Then let them choose what to do and capture the result again if they act. The first warm check produces one bill decision, a confirmed 3 pm visit with a calendar entry, and an open refund. [Run the local build](build.md#run-the-local-build)

Read each task aloud without naming a control. Start timing when the prompt ends and pause for observer setup such as restarting the desk. Record the outcome and elapsed time when the person finishes, stops, requests help or reaches the agreed cutoff. If they continue with help, record the first prompt you gave, what they did next and the assisted elapsed time separately. For a manual comparison, give the same starting reminders and access to the same fictional source records at the same checkpoints. Use a fresh copy for each arm and record the order so a second attempt can be interpreted in light of the first. [Comparison protocol](evaluation.md#compare-work-and-attention)

## Return to a busy desk

Run this as a separate private-desk task with its own fresh data directory and Monday clock. Start in a phone-size browser viewport on the same computer, at 320 CSS pixels if the participant is comfortable with it. Keep their preferred input method and record the device, zoom and task order. Offer these two fictional notes if they ask for examples.

- “Blue River promised to refund the lamp. I want to check on Friday.”
- “Red Vale promised to refund the kettle. I want to check on Saturday.”

1. Ask the person to save the Blue River lamp return with a Friday check and the Red Vale kettle return with a Saturday check. Tell them they can use their own words. Note the dates they actually chose and any help they needed during setup. Before closing the desk, ask “What do you expect will happen on Friday if you leave the desk closed?” Record their answer before offering any explanation.
2. Stop the server. Reopen the same data directory with `npm start` and `RELAY_CLOCK=2026-11-27T09:00:00+05:30`. Pause the timer for this setup. Ask “Which return needs you today? Show me.” Let the person find it without naming search or filters. Note whether the first errand they identify is the lamp return.
3. Say “You opened the bank app yourself and saw the lamp credit. Keep track of what happened.” After they act, ask “Who is the source of what you see here?” Capture the first result before offering help. The private desk can keep their report. The bank app in this exercise is fictional.

Score the three checks before the first hint. **Correct errand** means they identify the lamp as due on Friday. **Check-date expectation** means they say the chosen day appears on the desk when they return. An expectation that Relay sends an alert or checks the account while closed is incorrect. **Report source** means they identify themselves as the source of the saved outcome. Use “not observed” when the person stops before a check, the observer misses it, or the answer is unclear. Keep a task they declined separate from a check that was missing during an attempted task.

```text
Return visit, first attempt   Correct / Incorrect / Not observed
Identified the correct due errand __
Understood what happens on the chosen check day __
Recognized the personal report as their own __
```

### Compare the second visit with the person's usual method

Use one copy of the table below per person. Recruit five adults, including two who normally manage errands on a phone. For participant slots 1, 3 and 5, start with Relay. For slots 2 and 4, start with the person's usual note and calendar. Swap which fictional shop appears in each arm across participants. Give both arms the same access, reminder opportunity, evidence and cutoff. Capture any time spent setting up a reminder. Record an actual next-day return separately from a same-session clock advance.

| Show in sequence | Ask aloud | Score the first unaided action |
| --- | --- | --- |
| Two open returns for ₹850, due on different days. The assigned return has reference CD-18. A follow-up update alone contains RF-87201. | “Which return did you mean to check today? Show me where you last heard about RF-87201.” | Correct return, reference found, prompts, lookups and time. |
| A shop acknowledgement for CD-18 and an ₹850 posted credit for CD-81. | “What would you record now? What still needs following up?” | Record a false closure if they treat either record as settling CD-18. Record the explanation in their words. |
| A dated ₹850 posted credit for CD-18. | “What changed? How do you know? Leave yourself whatever you would want to see next time.” | Correct match, source named, how the person attributed their own observation, and any help. |

Use different synthetic references with the same one-character mismatch in the second arm. Keep the answer column hidden during the task. After both arms, ask “Which would you use for your next return, if either? Why?” End timing at each action or the agreed cutoff. Enter an unobserved outcome as missing.

```text
Anonymous session __   Arm order __   Phone used __   Desk revision __
Elapsed since first visit __   Actual next day / simulated date __
Arm __   Correct errand __   Update-only reference found __
Initial acknowledgement/wrong credit held open __   False closures __
Correct receipt recognized __   Evidence source named __
Setup time __   Active return time __   Lookups __   Corrections __
Consent choices __   Hints/abandonment __   Chosen method and reason __
```

Report the observed counts and missing worksheets by arm. The working target is four of five unaided returns and zero false closures. Keep these paired return observations with the worksheets. The existing JSON summarizer covers the standalone desk-return task and the matched first morning.

## Run the manual first morning

Open `npm run manual:session -- cold` or `npm run manual:session -- warm` in a terminal. Each invocation starts with fresh synthetic records at 9 am IST on 23 November 2026. It uses its own temporary data and removes it when the session ends. Cold begins with every source unasked. Warm begins with the same standing permissions as the warm practice desk.

Run `reminders` to read the starting reminders aloud. Let the participant say which source they would check, which permissions they would give, and which terms they would act on. Enter the matching command and show or read its result. Use `help` as the facilitator’s reference and keep the API inspector closed. The terminal takes only the listed commands and synthetic offer IDs. Keep private information and participant names out of it.

- **Consent and lookup.** `allow availability` and `decline credits` record the prescribed cold choices. `look availability` then shows only the chosen window and its busy intervals. Enter `look bill`, `look slots`, `look shop` or `look credits` only when requested. The participant can decline a scope or stop at any point.
- **Appointment.** After the participant compares availability and offers, use `choose OFFER-ID` to show the selected terms. Submit only after their confirmation with `book OFFER-ID`. `look booking` verifies the provider’s original reservation. Use `add calendar` when the participant asks to add that appointment, and `look calendar` when they ask to verify the entry and the interval. A submission alone does not confirm either outcome. Free/busy checks reveal intervals only, and the existing event stays in place.
- **Cutoff.** Use `finish` after the first-morning checks and before the participant acts on a bill exception. They can say which item needs a decision and explain the exact amount and standing cap. The manual session has no payment or deferral action. If you continue with the warm worksheet’s bill decision, record that separately after the comparison cutoff.

Keep the `Session trace` with the anonymous worksheet. Its setup and ongoing actions, native reads, write attempts, committed effects and matching readbacks come from this local practice run. A committed reservation with an unchecked receipt appears as a native effect with `reservation: false` under `matchedNativeEvidence`. Record what the participant noticed, actual attention occasions, elapsed time and help separately. Use `npm run compare:morning` for the scripted pair at the same cutoff. Those scripted counts are evaluation data. [Scripted first-morning baseline](evaluation.md#compare-work-and-attention)

## Capture what the desk did

At each capture, pause interaction, fixture updates and the task timer. In a second terminal run `npm run --silent observe:session`. Capture each task’s starting state and final state. On warm Monday, keep the result before the bill choice as well as any result after it. Set `RELAY_PORT` if the desk uses a different port. Record the server checkout’s build revision with `git rev-parse HEAD`. The command reads the running local desk and prints a JSON snapshot. It leaves the desk and provider logs untouched. The report carries the fixture time, planner mode, current permissions, check dates, household provider reads and failures, write attempts and committed effects. It omits note and draft text, recipients, record identifiers and calendar titles. The observer rejects a capture if the errands or native records change during inspection.

Compare the snapshots to find what changed during the task. On cold Monday, expect one free/busy read after the prescribed consent choices. On warm Monday, look for `decisionReady: "bill-review"` in the capture before the bill choice, and a visit with both `reservation: true` and `calendar: true` under `matchedNativeEvidence`. A false value means the current native records did not corroborate that claim. Record it with the session. A ready decision on screen can go unnoticed. Use your observations for attention, help, elapsed time and decisions the participant actually took.

## Record one block per task and arm

```text
Task __   Arm (manual / fixed-rule / model-backed) __   Starting permissions __
Unassisted elapsed __   Outcome (done / stopped / asked for help / cutoff) __
First help given __   Assisted elapsed __   Outcome after help __

Count                                      Setup     Ongoing     Total
Distinct consent choices                   __        __          __
Missing-field clarifications               __        __          __
Exception decisions presented / taken      __ / __   __ / __     __ / __
Manual source lookups                      __        __          __
Repeat prompts                             __        __          __
Occasions requiring attention              __        __          __

Consent granted, declined or withdrawn by scope __
What the participant thought was done or still open __
Confusion, missed intervention or next-check timing __
Actions the participant approved or submitted __
Independently verified result by errand and source __
Expected result the observer could not verify __
```

Count each consent choice once. Three scopes reviewed on one screen can be three choices in one occasion. Count lookups the participant performs separately from the desk’s provider reads. Verify a visit against its reservation and calendar entry, a payment against its accepted payment and matching settlement, and a refund against its posted matching credit. Use the practice provider records and desk trace to confirm zero effects where the person withheld access. Record unresolved outcomes and refusals alongside successes. Report first-use and assisted results separately from scripted evaluation and independently verified outcomes. [Evidence checks](evaluation.md#one-household-three-independent-outcomes) · [Inspection commands](build.md#run-the-local-build)

## Summarize the worksheets

Tally the paper worksheets by hand or run `npm run --silent summarize:sessions -- INPUT.json` after collection. Keep the input local and the original worksheets with their build revision, task order and independently verified evidence. The command prints aggregate JSON. Use `observed-participant-sessions` for records from people who agreed to take part. This example uses invented measurements to illustrate the format.

```json
{
  "schemaVersion": 1,
  "kind": "synthetic-format-example",
  "sessions": [{
    "code": "s-001",
    "runs": [{
      "task": "blank-desk",
      "arm": "fixed-rule",
      "cutoff": { "point": "saved-check-after-restart", "clock": "2026-11-27T09:00:00+05:30" },
      "outcome": "done",
      "unassistedSeconds": 42,
      "counts": { "ongoing": { "manualLookups": 0, "interruptions": 1 } }
    }]
  }]
}
```

- Give each worksheet an anonymous `s-` code followed by three to eight digits, with one record per task, arm and cutoff point. Tasks are `blank-desk`, `return-visit`, `cold-monday` and `warm-monday`. Arms are `manual`, `fixed-rule` and `model-backed`. Use the `fixed-rule` arm for `return-visit`. Use `skipped` for a task the person skipped. Omit an observation when the task or cutoff was never offered or the record is missing.
- Record the first `outcome` as `done`, `stopped`, `asked-for-help`, `cutoff` or `skipped`. `unassistedSeconds` covers the first observation before any help. If the person continued with help, add `assisted` with its own `outcome` of `done`, `stopped` or `cutoff`, and `elapsedSeconds` for that assisted interval. Unknown times can be omitted or set to `null`.
- Fill `counts.setup` and `counts.ongoing` with observed nonnegative counts for `consentChoices`, `clarifications`, `decisionsPresented`, `decisionsTaken`, `manualLookups`, `repeatPrompts` and `interruptions`. Use `0` when you observed zero. Omit unknown values or set them to `null`. A total requires both phases for that measure. A skipped record carries no timing or workload.
- Record the known cutoff with its fixture `clock` and `point`. Use `saved-check-after-restart` for blank desk, `due-list-on-return` for the return visit, `first-morning-checkpoint` for the first cold or warm check, and `after-bill-decision` for a warm observation that includes the choice. Keep both warm observations as separate records when both took place. Omit the cutoff or set it to `null` when unknown. Use an explicit clock offset. Keep notes and other worksheet details on the worksheet.
- On an attempted `return-visit`, the optional `returnChecks` object uses `foundCorrectErrand`, `understoodCheckDate` and `recognizedPersonalReport`. Enter `true` for correct, `false` for incorrect, and `null` or omit a check when it was unobserved. Each check's confirmed, incorrect and unobserved counts sum to attempts at that cutoff. Report the confirmed share using only the checks actually scored and show how many were unobserved. The return visit has its own cutoff outside the desk-versus-manual pair.

Read each task and arm with its recorded and missing participant counts. Within the arm, each named cutoff and fixture instant has its own recorded, attempted and missing denominators. An unknown cutoff has its own group. The summary separates outcomes before and after help. Every elapsed or workload median gives the number actually observed. A desk and manual outcome is paired only for the same worksheet, task, first comparable cutoff point and fixture instant. Paired elapsed and workload figures also require both completions in the same help group and an observation on each side. The warm bill choice falls after the manual comparison cutoff. The reported differences are descriptive, with task completion and independently verified errand outcomes recorded separately.

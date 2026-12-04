# Reproduce the release checks

GitHub Actions runs the same checks on Ubuntu 24.04 and Windows Server 2025 with Node.js 24.0.0 and 26.8.1. Each job starts from its own checkout and needs no provider credentials. The browser uses temporary local records and fixed clocks. It uses fixed rules for the ordinary desk and a simulated planner for the wrong-target check. The n8n check inspects the workflow offline. [Verification workflow](../.github/workflows/verify.yml)

On 4 December a clean Windows checkout of `9161deb` passed all 311 engine tests and all 28 Chromium scenarios. For a fresh ₹463.19 return the normal UI made zero ledger reads before consent, one after an unrelated credit, zero while access was withdrawn and one after it was restored. That last check verified the posted receipt. The native outbox recorded zero attempts. The public practice replay and its eleven-chapter walkthrough also passed their production browser checks. [Tested revision](https://github.com/Junaid2-7777/relay-desk/commit/9161deb0f846844c3584dc533b06eacfdb9909f9) · [Run the refund challenge](demo.md#a-fresh-refund-under-changing-permissions)

## Run the offline checks

Run these commands from the checkout root. Each exits with a nonzero status when its acceptance check fails.

```console
npm run evaluate
npm run compare:planners
npm run compare:morning
npm run check:n8n
npm run benchmark:notices
node scripts/replay-scholarship.mjs
node scripts/replay-scholarship-notices.mjs
```

The planner comparison records interpretation misses and outcomes after scripted review. The morning comparison checks the manual and fixed-rule arms against the same starting permissions and cutoff. The notice benchmark exercises 12 authored Scrapes responses through the production adapter, including missing and contradictory evidence. CI keeps the result as `notice-boundaries.json`. The two scholarship replays cover separate case-authority and public-notice histories. [Scoring and interpretation](evaluation.md) · [Notice benchmark](olostep.md#authored-benchmark)

The Windows evaluation runs up to two test files at a time. Each planner comparison gives the loopback HTTP exchange 20 seconds for the practice desk and its SQLite fixtures. A model preview also gets its configured planner deadline. The report records both budgets for a live run. An incomplete checkpoint is a failed run.

The source checks replay a failed Olostep recheck through a restart and keep already pinned evidence readable. The Cyberwave replay separates a failed attempt from the last successful read and the last scoped equipment event, with zero appointment effects. [Public notice tests](../test/source-checks.test.mjs) · [Equipment evidence tests](../test/equipment-evidence.test.mjs)

## Replay the browser checks

Install the locked development dependency and its matching Chromium headless shell. Linux runners use `install --with-deps --only-shell chromium` to install any missing OS libraries. The normal desk has no third-party runtime dependencies. [Playwright CI instructions](https://playwright.dev/docs/ci)

```console
npm ci --ignore-scripts
node node_modules/playwright-core/cli.js install --only-shell chromium
npm run check:browser
```

- **Private first use, 1280 CSS pixels.** A keyboard user types the refund note, reviews Friday, and saves. After a reload at Friday's fixture clock the same note is due, with the refund open. The local inspector shows zero grants and provider effects.
- **Wrong planner target, 320 CSS pixels.** A simulated planner suggests the library record `member-456`. Editing the goal to `member-126` clears the suggested source and reference in setup. After saving, reloading, agreeing on the corrected check and allowing it separately, the issuer log shows one read of `member-126`. A second synthetic note exercises the local fallback label.
- **Returning private desk, 320 CSS pixels.** Search saved notes, clear a filter with focus on the search box, and bring the desk to the foreground at Friday midnight IST. The due label and count update while the open edit retains its text and keyboard focus.
- **Time zones and return visits, 320 CSS pixels.** A new Los Angeles desk starts on 4 December while Kolkata is already on 5 December. Changing the desk zone updates due counts. Three check dates retain their order after reload and restore. A lookup for a reference saved only in an update shows a matching excerpt. A separate two-tab run preserves a dirty draft and its keyboard focus while refreshing another errand's date.
- **Two saved refund notes, 320 CSS pixels.** Reopen the desk with two refunds that have the same default goal. Read each person's original words on its card. Use the due shortcut by keyboard to clear a search and see the refund due on Friday. The inspector shows zero grants and provider effects.
- **Log a check and choose the next date.** While viewing due errands, record a missing credit and move the check to Friday. After reload the errand remains open, and the update shows the date chosen with it. A separate two-tab case preserves both input fields when a competing edit changes the date and requires a new save.
- **Private resolution and export, 640 CSS pixels.** Resolve a due errand, download both records while viewing only resolved errands, and reopen the same errand. The downloaded history identifies the person as the source. The due date is retained and the inspector shows zero grants and provider effects.
- **Private backup and restore, 320 CSS pixels.** Download an actual private desk backup, reject an invalid file, preview one errand before it is saved, then restore it by keyboard. Previewing the same backup again reports that the errand is already saved. The original report and check date survive reload.
- **Edits during private restore.** Delay the restore's desk refresh while saving one edit and typing another. The newer saved version and the other edit's text and keyboard focus survive the delayed response.
- **Warm bill, 320 CSS pixels.** The keyboard reaches the morning check and the decision to leave the bill unpaid. The screen shows ₹850, ₹1,180 and the ₹900 standing limit, with no horizontal page overflow. After deferral the bill heading receives focus. The saved record identifies the deferred invoice revision and the biller has zero payment attempts or payments.
- **Pay once, 390 CSS pixels.** Leave a booked visit waiting for its calendar entry. A same-price invoice revision requires a fresh decision. After a lost reply, reload and recover the original payment from its bill card. A settlement one paisa short leaves it pending and the exact settlement closes it. The biller records one attempt. The visit and refund logs stay unchanged until the separate household check.
- **Scholarship follow-up, 320 CSS pixels.** Compare both stages across the archived Ministry editions, where 30 November changes from the district cutoff to the institute cutoff. Save an application with an 11 December check and reload. The card retains the 31 October district passage and link. Advance the server clock before allowing access. The new grant enables the receipt button without a reload. Retrying a lost reply reuses the first read. A fresh check verifies the same errand once the matching district receipt arrives.
- **Notice recovery.** The newer release enables a follow-up while the earlier one is slow or unavailable. A failed newer check leaves the last confirmed passage readable and blocks a new save. A stale browser in another source mode asks for a reload before dispatch. Rechecking an edition preserves the reference and date in an unsaved follow-up.
- **Sponsor outages, 320 CSS pixels.** Simulate an Olostep timeout and a Cyberwave outage, then reload. The saved scholarship still shows its pinned passage. The desk reports the failed notice attempt and blocks a new follow-up from that comparison. The equipment panel preserves three distinct times and makes zero appointment changes.
- **Crustdata company follow-up, 320 CSS pixels.** Choose between company records on the same domain. Confirm a lead and start a practice follow-up through ordinary intake. An existing draft is preserved and starting the new errand produces no grants or payment effects.

The browser writes Playwright traces to `.relay/verification/`. The two backup checks each open a source and destination desk and write a trace for both. Open a trace locally to inspect the actions, DOM and screenshots. CI keeps the traces, test log and comparison and scholarship reports for fourteen days in the artifact attached to each matrix job. [Browser checks](../scripts/browser-smoke.mjs)

```console
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-first-use.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-due-list.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-resolution-and-export.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-backup-restore-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-concurrent-restore.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/warm-bill-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/bill-only-payment.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/scholarship-followup-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/sponsor-outage-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/company-followup-320.zip
```

## Check the hosted practice demo

Build the public files and play the replay from a local server. The check exercises all three cases at phone width with keyboard controls and repeats the opening state in an independent desktop browser context. Pass a deployment URL to the same check to test a published copy signed out. [Hosted build](../hosted/README.md)

```console
node hosted/build.mjs
node hosted/check.mjs
```

The public product site adds a playable receipt, a setup guide and a link to the full practice desk. Its browser check exercises the receipt, the setup clipboard, the practice round trip and recovery after a failed replay load. [Live product site](https://relay-desk-site.vercel.app/) · [Product site build](../website/README.md)

```console
node website/build.mjs
node website/check-lab.mjs
node website/check-walkthrough.mjs
```

The walkthrough check opens all eleven chapters through the public route. It exercises feature search, keyboard step controls, links to the three public cases, the enlarged screenshot view, 200% text resize and script-free reading on a narrow viewport. [Live walkthrough](https://relay-desk-site.vercel.app/walkthrough/)

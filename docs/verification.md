# Reproduce the release checks

GitHub Actions runs the same checks on Ubuntu 24.04 and Windows Server 2025 with Node.js 24.0.0 and 26.8.1. Each job starts from its own checkout and needs no provider credentials. The browser uses temporary local records, fixed clocks and the fixed-rule planner. The n8n check inspects the workflow offline. [Verification workflow](../.github/workflows/verify.yml)

## Run the offline checks

Run these commands from the checkout root. Each exits with a nonzero status when its acceptance check fails.

```console
npm run evaluate
npm run compare:planners
npm run compare:morning
npm run check:n8n
node scripts/replay-scholarship.mjs
node scripts/replay-scholarship-notices.mjs
```

The planner comparison records interpretation misses and outcomes after scripted review. The morning comparison checks the manual and fixed-rule arms against the same starting permissions and cutoff. The two scholarship replays cover separate case-authority and public-notice histories. [Scoring and interpretation](evaluation.md)

## Replay the browser checks

Install the locked development dependency and its matching Chromium headless shell. Linux runners use `install --with-deps --only-shell chromium` to install any missing OS libraries. The normal desk has no third-party runtime dependencies. [Playwright CI instructions](https://playwright.dev/docs/ci)

```console
npm ci --ignore-scripts
node node_modules/playwright-core/cli.js install --only-shell chromium
npm run check:browser
```

- **Private first use, 1280 CSS pixels.** A keyboard user types the refund note, reviews Friday, and saves. After a reload at Friday's fixture clock the same note is due, with the refund open. The local inspector shows zero grants and provider effects.
- **Returning private desk, 320 CSS pixels.** Search saved notes, clear a filter with focus on the search box, and bring the desk to the foreground at Friday midnight IST. The due label and count update while the open edit retains its text and keyboard focus.
- **Private resolution and export, 640 CSS pixels.** Resolve a due errand, download both records while viewing only resolved errands, and reopen the same errand. The downloaded history identifies the person as the source. The due date is retained and the inspector shows zero grants and provider effects.
- **Private backup and restore, 320 CSS pixels.** Download an actual private desk backup, reject an invalid file, preview one errand before it is saved, then restore it by keyboard. Previewing the same backup again reports that the errand is already saved. The original report and check date survive reload.
- **Edits during private restore.** Delay the restore's desk refresh while saving one edit and typing another. The newer saved version and the other edit's text and keyboard focus survive the delayed response.
- **Warm bill, 320 CSS pixels.** The keyboard reaches the morning check and the decision to leave the bill unpaid. The screen shows ₹850, ₹1,180 and the ₹900 standing limit, with no horizontal page overflow. After deferral the bill heading receives focus. The saved record identifies the deferred invoice revision and the biller has zero payment attempts or payments.
- **Scholarship follow-up, 320 CSS pixels.** Compare the two archived Ministry editions, save a synthetic application reference with an 11 December check, then reload. The card retains the 31 October notice's exact passage and link. Before consent, a household check reads zero district records. After consent, a receipt for another reference leaves the application open. The matching district receipt verifies the same saved errand.

The browser writes Playwright traces to `.relay/verification/`. The two backup checks each open a source and destination desk and write a trace for both. Open a trace locally to inspect the actions, DOM and screenshots. CI keeps the traces, test log and comparison and scholarship reports for fourteen days in the artifact attached to each matrix job. [Browser checks](../scripts/browser-smoke.mjs)

```console
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-first-use.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-due-list.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-resolution-and-export.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-backup-restore-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/private-concurrent-restore.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/warm-bill-320.zip
node node_modules/playwright-core/cli.js show-trace .relay/verification/scholarship-followup-320.zip
```

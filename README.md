<h1>
  <a href="https://relay-desk-site.vercel.app/practice/#refund">
    <picture>
      <source media="(max-width: 600px)" srcset="docs/images/readme-cover-mobile.webp">
      <img src="docs/images/readme-cover.webp" width="1080" alt="Relay Desk — play the refund case and see which of two ₹1,249 credits settles your return.">
    </picture>
  </a>
</h1>

**Relay Desk is a personal assistant for the errands you’d otherwise chase yourself.** Start with a private note on your computer. In the practice household, give Relay permission to trace a refund, book a repair around your calendar or hold a bill above your limit. Open a finished errand to see who confirmed it.

**[Play the two-click refund demo](https://relay-desk-site.vercel.app/practice/#refund)** · [Type a fictional errand](https://relay-desk-site.vercel.app/sample/) · [Watch the 73-second demo](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-practice.mp4)

## One morning with Relay Desk

In a scripted morning with simulated accounts and permissions already in place, the household made **seven manual lookups**. With Relay, they clicked **Check your errands** once and got the same three outcomes. [Reproduce the comparison](docs/evaluation.md#scripted-morning-baseline)

- **Refund still open.** The shop promised ₹1,249. Relay kept waiting for the matching credit. Try the demo to see what happens when the right amount lands against the wrong return.
- **Broadband visit confirmed for 3 pm.** The 11 am slot clashed with the household’s calendar. Relay booked the free afternoon slot and verified both the provider’s confirmation and the calendar entry.
- **Electricity bill needs your decision.** The bill rose from ₹850 to ₹1,180. Relay left it unpaid and asked whether to approve that amount once. The household’s ₹900 limit still applies to the next bill.

### Check the evidence

Two scholarship notices from India’s Ministry of Education both said **30 November**. Relay used Olostep to retrieve both notices and quoted the lines that assigned that deadline to the district in one notice and the institute in the next. The revised district deadline was **15 December**. [Live source records](docs/olostep.md#live-observations) · [12-case notice benchmark](docs/olostep.md#authored-benchmark)

The optional AI planner recovered two visit requests the fixed rules missed. It passed **25 of 36 attempts** across 12 AI-authored errands. After the test supplied the agreed instructions and permissions, all **80 provider checks** matched the expected outcomes across the fixed-rule and live runs. [Planner benchmark and misses](docs/ai-comparison.md#case-results) · [Test cases (JSON)](fixtures/ai-comparison/manifest.json) · [Results (JSON)](fixtures/ai-comparison/results.json)

## Start with one errand

> The shop said it would refund me. Can you help me check on Friday?

That’s enough to start. Relay keeps the note and the day you want to check. When you return, due and overdue errands come first. Search your saved notes, record what you learned, or prepare a draft message. A second promise from the shop leaves the refund open. Once you see the outcome yourself, select **Mark resolved**. You can reopen it and keep both decisions in its history. Notes and drafts stay on this computer.

**Current stage · Local desk and synthetic household.** [Live product site](https://relay-desk-site.vercel.app/) · [Step-by-step walkthrough](https://relay-desk-site.vercel.app/walkthrough/) · [Recorded demo](docs/demo.md#recorded-walkthrough) · [Judging evidence](docs/hackathon.md#what-a-judge-should-be-able-to-verify) · [2 December project audit](docs/project-audit.md) · [Five-slide pitch PDF](docs/relay-desk-pitch.pdf)

Run the local desk with Node.js 24 or newer. The app uses Node’s built-in HTTP and SQLite modules.

```sh
npm start
```

Saved notes stay in `.relay/desk.sqlite`. Private notes stay on the private desk even if you point a practice session at the same directory. **Download private errands** saves a plain-text copy of your errands, updates, saved drafts and resolution reports. **Restore from a backup** previews what can be added on this desk or a fresh one. [Open Relay Desk](http://127.0.0.1:4173) · [Backup and restore](docs/private-export.md)

Use `npm run reset` to start the three-errand practice household on 23 November 2026 IST. Select **Check your errands** to see the morning brief. To start with no permissions, use `npm run reset -- --cold`. To reopen the practice desk, use `npm run demo`. Stop the desk before switching commands. The practice desk uses `.relay/demo` by default.

To try a refund of your own, save a synthetic note in practice, confirm its return reference and amount, and allow the specific sources it needs. A same-value credit for a different return leaves it open. [Run the new refund walkthrough](docs/demo.md#track-a-refund-you-entered)

Try a new synthetic invoice through the same intake. Grant invoice read and payment separately, review a revision above its limit, then verify settlement against the biller's own record. [Run the invoice walkthrough](docs/demo.md#carry-a-new-invoice-to-settlement)

Run `npm run check:n8n` to check the optional planner setup offline. When you are ready to try model-backed intake, import the workflow into n8n and attach your OpenAI credential there. [Connect the practice planner](docs/n8n.md)

The published planner matched 9 of 12 and 10 of 12 initial interpretations in two public synthetic rehearsals. The second run had one visible fallback. Both reached all twelve expected outcomes after review. [Live rehearsals and misses](docs/evaluation.md#rehearse-with-the-published-planner)

### From a public deadline to your own follow-up

Run `npm run reset -- --cold`, open **Source checks** and choose **Compare notices**. The Ministry moved institute verification from **15 to 30 November** and district verification from **30 November to 15 December 2026**. Relay shows the exact passage for each office. Save a synthetic application and your own next check, then confirm what happened using the practice district's matching receipt. [Walk through the case](docs/demo.md#compare-the-public-deadline) · [Watch the 33-second Olostep demo](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4)

The clip opens with an earlier live Olostep district comparison. The next scenes replay both archived notices and show a synthetic application staying open after the wrong receipt and completing on the matching district receipt. A separate live run retrieved all four dates. [Live observations](docs/olostep.md#live-observations)

Use `npm run demo:sources -- --reset` to load credentials from the ignored `.env`. The ordinary reset includes labeled offline replays. **Check equipment connection** reads the designated practice twin. The visit still needs provider and calendar confirmation. [Olostep live evidence](docs/olostep.md) · [Cyberwave setup](docs/cyberwave.md)

Use the company lookup in **Source checks** to find a public company name for a sample biller. Confirm a lead and start a synthetic follow-up through the ordinary intake. [Crustdata walkthrough](docs/crustdata.md)

### Public notice benchmark

Run `npm run benchmark:notices` to check how the desk handles missing, conflicting and misattributed deadline evidence. All 12 authored cases passed on Node 24 and 26 with zero unsupported dates and zero live provider calls. Each case checks a single allowlisted publisher URL and a request for text. [Benchmark cases](fixtures/scholarship/olostep-benchmark.json) · [Runner](scripts/benchmark-notices.mjs)

### Tools and models

Node.js and SQLite run the desk. Playwright and Chromium run the browser checks. Vercel serves the browser-only practice replay. Olostep Scrapes retrieves public Ministry notices, Cyberwave REST reads the dedicated practice twin, and Crustdata Company Identify suggests public company leads. The n8n practice planner uses OpenAI's `gpt-5.4-mini` alias through the n8n Gateway. Household account records, payments, bookings and individual application receipts are synthetic. Codex assisted with research, writing, design and implementation. [Hosted build](hosted/README.md) · [Workflow configuration](docs/n8n.md) · [Sources and limits](docs/sources.md)

Run `npm run evaluate` for automated checks, or `npm run compare:planners` to replay twelve synthetic scenarios against fixed rules and authored planner responses. The comparison reports each interpretation and provider outcome. [Build and verification commands](docs/build.md#run-the-local-build)

The Windows and Linux verification matrix also runs a keyboard and narrow-screen browser replay. [Reproduce the checks](docs/verification.md)

Run `npm run compare:morning` to compare scripted manual follow-up with fixed rules for the cold and warm practice mornings. [Scripted morning baseline](docs/evaluation.md#scripted-morning-baseline)

Run `npm run compare:held-out -- .relay/evaluator.json` after freezing the build and collecting the evaluator's synthetic cases. The command pairs three n8n trials per case with a fixed-rule run. [Held-out comparison guide](docs/held-out.md)

On a separate set of twelve AI-authored errands, fixed rules passed 6/12 cases and the live planner passed 25/36 attempts. It missed all nine receipt interpretations. After scripted setup, every provider checkpoint matched. The planner remains optional. [Case results, fallbacks and reproducible inputs](docs/ai-comparison.md)

## When you want Relay to take more off your hands

Suppose you’ve asked Relay to watch a return, book a free broadband visit on Tuesday afternoon and pay your electricity bill up to ₹900. Here is the proposed morning brief for one synthetic household.

| Your errand | What Relay would do | What you’d see |
| --- | --- | --- |
| “Did my ₹1,249 refund come through?” | With your permission, check the incoming credit against the return. If it’s overdue, prepare a follow-up for you to review. | **Waiting for credit.** The refund stays open until the matching credit posts. |
| “Book the broadband visit around my calendar.” | Check the offered times. The 11 am slot conflicts with an existing commitment. Book the free 3 pm visit with the provider and add it to your calendar. | **Booked for Tuesday at 3 pm.** You can open the provider confirmation and calendar entry. |
| “Handle this bill up to ₹900.” | The bill changed from ₹850 to ₹1,180. Hold payment and bring you the revised amount. | **Pay ₹1,180 once** or **Leave unpaid**. If you approve it, your next bill still has a ₹900 limit. |

<img src="docs/images/relay-desk-briefing.png" width="470" alt="Proposed morning briefing. The revised electricity bill needs one decision. Relay is watching for the refund credit and the broadband provider has confirmed Tuesday at 3 pm.">

## Can it handle a different errand?

A student waiting for a scholarship decision needs to know which office still has the application. Someone closing a library membership needs confirmation from the library. Both should be able to start by saying what they’re waiting for. A reply saying “we received your request” leaves the errand open. If Relay has no authorized way to check the outcome, it should say what is missing. [Product brief](docs/problem.md) · [Scholarship example](docs/scholarship-sources.md)

The evaluation asks someone outside the team to supply an unfamiliar errand after the build is frozen. It also tests whether people can start without connecting accounts, whether Relay stays within permission, and how many checks a person still has to do themselves. [Evaluation and baselines](docs/evaluation.md)

## Project materials

Prepared for **Homingo Hack Days, Agents A3 · A personal staff for everyone**. The live authored rehearsals are published. The independent planner comparison and participant study are pending. [Official brief](https://hackathon.homingo.co.in/hackathons/edition-01/problem-statements#a3) · [Live rehearsal results](docs/evaluation.md#rehearse-with-the-published-planner) · [Roadmap](roadmap.md#build-order)

- [A3 design audit](docs/decision.md) · [Research and provider sources](docs/sources.md) · [Everyday experience](docs/experience.md)
- [Build order](roadmap.md) · [First build review](docs/build.md) · [Contributor guide](agents.md)
- [Judge walkthrough](docs/demo.md) · [Submission checklist](docs/hackathon.md)
- [Design guide and logos](DESIGN.md) · [Printable identity sheets](docs/brand/identity.pdf) · [Editable identity source](docs/brand/identity.pptx)

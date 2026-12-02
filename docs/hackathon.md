# Homingo Hack Days · Edition 01

Relay Desk is a solo entry prepared for **Agents A3 · A personal staff for everyone**. Homingo asks for an assistant people can trust with everyday administration, including appointments, bills and refunds. The Agents track emphasizes realistic completion, planning and tool use, limits, confirmations and fallbacks. The organizer's guide to the statements also emphasizes live operation, measured results, work on the hard part of the problem and a credible path to growth. [Official A3 statement](https://hackathon.homingo.co.in/hackathons/edition-01/problem-statements#a3) · [Official edition data](https://api.homingo.co.in/api/hackathons/edition-01) · [Agents track](https://hackathon.homingo.co.in/tracks#agents)

## What a judge should be able to verify

| Published criterion | Evidence a judge can check today |
| --- | --- |
| Problem fit & impact | Enter one refund note and get a useful next check without connecting an account. In the matched warm rehearsal, manual follow-up took seven lookups and the desk took one check click. Each arm surfaced the same bill decision at the cutoff. [First use](evaluation.md#first-use-acceptance) · [Scripted baseline](evaluation.md#scripted-morning-baseline) |
| Technical depth | Book the eligible free slot and read it back from both the provider and the calendar. Compare quoted deadlines for two Ministry offices, then attach the district date to a follow-up that advances on a matching district receipt. Successful live checks recovered all four stage dates. [Booking walkthrough](demo.md#book-through-a-different-practice-provider) · [Olostep live checks](olostep.md#live-observations) |
| Reliability & evaluation | Try a wrong-return credit or a bill change after approval. Inspect the outcome and attempted writes. The authored notice benchmark passed 12/12 with zero unsupported dates. Published n8n rehearsals matched 9/12 and 10/12 initial interpretations, with 12/12 outcomes in each after scripted review. [Fault walkthroughs](demo.md#let-the-judge-break-the-plan) · [Notice benchmark](../README.md#public-notice-benchmark) · [Live runs and misses](evaluation.md#rehearse-with-the-published-planner) |
| Product & experience | Try keyboard-only intake, a bill decision at 320 CSS pixels or restoring a private errand into an empty desk. [Browser traces](verification.md#replay-the-browser-checks) · [Restore walkthrough](private-export.md#restore-a-private-backup) |
| Demo & communication | Play the 73-second demonstration and seek to the posted refund receipt. The 33-second Olostep clip labels the live district comparison, archived two-stage replay and synthetic receipt. [Main demo](demo.md#recorded-walkthrough) · [Olostep evidence clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) |

The first audience is people in India managing their own household errands. Refunds and benefits deadlines give them a reason to return, even on a local desk with no connected accounts. Build from there by adding issuer reads to the recurring errands people already bring. Participant sessions will test return use and which source people would grant. Pricing and use by organizations are open research questions. [Product brief](problem.md) · [Returning-desk exercise](participant-session.md#return-to-a-busy-desk)

The browser, scripted baseline and model trials above use practice records. The public notices come from the Ministry through Olostep. The authenticated Cyberwave check reads a dedicated practice twin. [Edition judging rubric](https://hackathon.homingo.co.in/hackathons/edition-01#judging) · [Sources and limits](sources.md)

## Priority checklist

1. **Put the working flow and measured results first.** Give judges one place to launch the desk, see a refusal or recovery, and trace a completed task to its source. Keep authored trials and independent findings labeled.
2. **Show Olostep's contribution.** The clip leads from a changed deadline to the matching district receipt and labels each source. The benchmark checks how the adapter handles ambiguous and substituted evidence. Pair the clip with a short public post using Olostep's official tag. [Clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) · [Benchmark](olostep.md#authored-benchmark) · [Post drafts](olostep-post.md)
3. **Demonstrate Cyberwave's effect on visit preparation.** The source panel shows the latest check, last successful read and last reported connection change when available. Try a restart and an outage with the replay tests. [Cyberwave walkthrough and checks](cyberwave.md)
4. **Complete the eligibility checks.** Confirm the Cyberwave referral signup, keep the Keploy star verified and send the entry during the published window.
5. **Add independent evidence as it becomes available.** Run the frozen cases from the evaluator and observe the return visit with people outside the build. Record the denominators and misses. [Evidence roadmap](../roadmap.md#build-order)

## Before submission

The participant dashboard lists a solo Agents entry and a submission window from **4 December 2026 at 00:00 IST** to **6 December at 23:59 IST**. Homingo requires a public repository with setup instructions and a short working-video link. [Participant dashboard](https://hackathon.homingo.co.in/me) · [Official timeline](https://hackathon.homingo.co.in/hackathons/edition-01#timeline) · [Submission requirements](https://hackathon.homingo.co.in/hackathons/edition-01#rules)

- [x] Publish the build in a public repository and verify the README setup from a fresh clone. [Repository](https://github.com/Junaid2-7777/relay-desk) · [Build and tools](../README.md)
- [x] Record a short working demo using synthetic errands, accounts and provider receipts. [Captioned recording and transcript](demo.md#recorded-walkthrough)
- [x] Verify signed-out access to the repository and the complete recording. [Recording and transcript](demo.md#recorded-walkthrough)
- [x] Report scripted rehearsal results with failures and denominators. [2 December audit](project-audit.md#checks-reproduced) · [24 November results](evaluation.md#rehearsal-results-from-24-november-2026)
- [x] Disclose the libraries, public APIs, model and AI coding assistant in the README. The competition build began on 21 November 2026. Keep any public demo or evaluation on open or synthetic data. [Tools and models](../README.md#tools-and-models) · [Official rules](https://hackathon.homingo.co.in/hackathons/edition-01#rules)
- [x] Play the exact judge link in a fresh signed-out desktop browser and seek to the final refund receipt. [Judge video](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-practice.mp4)
- [x] Verify the optional Vercel link signed out. The public replay covers the refund, the revised bill and the scholarship case. [Playable practice demo](https://relay-desk-demo.vercel.app/) · [Verification](../hosted/README.md)
- [ ] Repeat playback and seeking on another device before confirming the entry.
- [ ] Submit the repository and video from the participant dashboard and reopen the saved entry. A deployed link and pitch deck are optional. [Edition rules and submission requirements](https://hackathon.homingo.co.in/hackathons/edition-01#rules) · [Participant dashboard](https://hackathon.homingo.co.in/me)

The independent planner comparison and participant observations are project evidence goals. At submission, include the results available, label any prerecorded planner trace at playback and identify any pending trials or sessions. [Evidence roadmap](../roadmap.md#build-order)

## Sponsor entries

The overall winner receives ₹5,000. The top three receive SurgeLabs recommendation certificates, and everyone who submits receives a participation certificate. [Edition prizes](https://hackathon.homingo.co.in/hackathons/edition-01#prizes)

### Olostep

Olostep selects winners from LinkedIn or X posts that tag the company and show a useful project built with it. First place receives $100 and one million credits valid for one month. Second and third place receive $50 and $25. [Olostep prize rules](https://hackathon.homingo.co.in/prizes#olostep)

- [x] Prepare a 33-second clip with the live district comparison, archived two-stage replay and the synthetic application staying open after a wrong receipt before a matching receipt verifies it. [Olostep evidence clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4)
- [x] Play the updated clip signed out and seek to the final district receipt. The exact link passed in desktop Chromium and a separate mobile-emulated context. [Olostep evidence clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) · [Earlier live district recording](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-olostep.mp4)
- [x] Prepare both captions and verify the actual Olostep account links. [Post drafts](olostep-post.md)
- [ ] Publish one version with the active company tag. [Olostep on LinkedIn](https://www.linkedin.com/company/olostep/) · [@olostep on X](https://x.com/olostep)

### Cyberwave

Sign up with your email through the Hack Days link, use Cyberwave in the project, and submit in the participant dashboard. The signup offers 50 credits worth €50 and the best-use winner receives 100 credits worth €100. [Cyberwave prize and signup link](https://hackathon.homingo.co.in/prizes#cyberwave)

- [x] Verify an authenticated Cyberwave read on the hosted practice twin and reopen the saved observation. The provider returned empty history and the desk displayed an unknown connection state with a successful-read time. [Hosted observation](cyberwave.md#hosted-observation)
- [x] Exercise a restart and an outage with simulated provider responses. The tests check scoped saved evidence and inspect both appointment stores for changes. [Equipment evidence tests](../test/equipment-evidence.test.mjs)
- [ ] Confirm the signup used the Hack Days referral and include the integration in the dashboard entry. [Cyberwave prize and signup link](https://hackathon.homingo.co.in/prizes#cyberwave)
- [ ] Capture a matching live connection event if the provider persists one. The labeled replay demonstrates the disconnect path. [Cyberwave setup](cyberwave.md)

### Keploy

Registered entrants qualify for the top-three gold, silver and bronze badges by starring the official repository and completing the ordinary entry. [Keploy badge rules](https://hackathon.homingo.co.in/prizes#keploy)

- [x] Confirm Homingo's signed-in dashboard shows the Keploy star as verified. [Participant dashboard](https://hackathon.homingo.co.in/me) · [Official repository](https://github.com/keploy/keploy)
- [ ] Submit the public project from the participant dashboard during the entry window. [Participant dashboard](https://hackathon.homingo.co.in/me)

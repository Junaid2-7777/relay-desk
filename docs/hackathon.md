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

1. **Open with the two ₹1,249 credits.** In the preset replay, choose **Check a same-amount credit**, then **Check the next credit**. The first belongs to another return. The second verifies this one and shows the posted receipt. In the video the other return is explained by 0:52, the verified status appears at 1:04 and the receipt ID at 1:07. A judge can choose a fresh synthetic reference and amount in the local app. [Try the synthetic replay](https://relay-desk-site.vercel.app/practice/) · [Watch the working demo](demo.md#recorded-walkthrough) · [Run the editable case locally](demo.md#track-a-refund-you-entered)
2. **Make the pitch answer “What did it do?”** Show how the person reviews a proposed target, grants access and checks the provider's receipt. Identify the fixed-rule app, the optional n8n planner and the preset replay wherever they appear. Use the matched warm rehearsal and both published planner runs for the results slide. Give the sample sizes, the fallback and the work supplied during review. [Scripted comparison](evaluation.md#scripted-morning-baseline) · [Planner results](evaluation.md#rehearse-with-the-published-planner)
3. **Save a complete entry early.** The entrant can update it through the deadline. Add independent trials or participant observations if they finish in time, with their denominators and misses. Complete sponsor-specific steps after the core entry is saved. [Entry checks](#before-submission) · [Build order](../roadmap.md#build-order) · [Sponsor entries](#sponsor-entries)

## Before submission

The solo Agents entry is open from **4 December 2026 at 00:00 IST** to **6 December at 23:59 IST**. Homingo requires **three links** covering the public GitHub repository with setup instructions, a short video showing the working build, and a short pitch deck covering the problem, approach, architecture and results. A deployed site is optional. [Participant dashboard](https://hackathon.homingo.co.in/me) · [Official timeline](https://hackathon.homingo.co.in/hackathons/edition-01#timeline) · [Submission requirements](https://hackathon.homingo.co.in/hackathons/edition-01#rules)

- [x] Publish the build in a public repository and verify the README setup from a fresh clone. [Repository](https://github.com/Junaid2-7777/relay-desk) · [Build and tools](../README.md)
- [x] Record a short working demo using synthetic errands, accounts and provider receipts. [Captioned recording and transcript](demo.md#recorded-walkthrough)
- [x] Verify signed-out access to the repository and the complete recording. [Recording and transcript](demo.md#recorded-walkthrough)
- [x] Report scripted rehearsal results with failures and denominators. [2 December audit](project-audit.md#checks-reproduced) · [24 November results](evaluation.md#rehearsal-results-from-24-november-2026)
- [x] Disclose the libraries, public APIs, model and AI coding assistant in the README. The competition build began on 21 November 2026. Keep any public demo or evaluation on open or synthetic data. [Tools and models](../README.md#tools-and-models) · [Official rules](https://hackathon.homingo.co.in/hackathons/edition-01#rules)
- [x] Play the submitted unlisted YouTube video in a signed-out Vivaldi private window. Seeking showed the wrong-credit caption and then the verified refund with receipt `demo-posted-refund`. YouTube asked the signed-out Linux cloud browser to confirm it was human. The same recording played from the direct MP4 on that VM. The README and the public practice page both link to the MP4. [Public MP4](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-practice.mp4) · [Transcript](demo.md#recorded-walkthrough)
- [x] Replace the proposed tests with measured results and inspect all five slides in the PowerPoint and Canva editions. On the Linux VM the pinned raw PDF returned HTTP 200 without cookies. All five pages rendered legibly, including the corrected slide 2 cues and the slide 5 check control. [Submitted PDF](https://raw.githubusercontent.com/Junaid2-7777/relay-desk/d9ec856a26518ef52a81af255129221a01469227/docs/relay-desk-pitch.pdf) · [Pitch master](relay-desk-pitch.pptx)
- [ ] Repeat the entry check on a second physical device if one becomes available. The rehearsals cover a Windows PC, a separate Linux cloud VM and a 320-pixel browser viewport. The production replay runs through both credits. [Public practice replay](https://relay-desk-site.vercel.app/practice/) · [Cold refund challenge](demo.md#a-fresh-refund-under-changing-permissions)
- [x] Submit the entry and reopen the dashboard. Homingo confirmed **Relay Desk** on **4 December at 14:32 IST**. After editing, the reloaded entry showed the public GitHub repository, the unlisted YouTube demo, the pinned raw PDF, and the direct practice URL. [Participant dashboard](https://hackathon.homingo.co.in/me) · [Entry rules](https://hackathon.homingo.co.in/hackathons/edition-01#rules)

Dot supplied a separate frozen set of twelve AI-authored cases. The live planner passed 25/36 attempts, below the 33/36 threshold. All 80 post-setup checkpoints matched. Independent human evaluation and participant observations remain open. [Case results and limits](ai-comparison.md) · [Evidence roadmap](../roadmap.md#build-order)

## Sponsor entries

The overall winner receives ₹5,000. The top three receive SurgeLabs recommendation certificates, and everyone who submits receives a participation certificate. [Edition prizes](https://hackathon.homingo.co.in/hackathons/edition-01#prizes)

### Olostep

Olostep selects winners from LinkedIn or X posts that tag the company and show a useful project built with it. First place receives $100 and one million credits valid for one month. Second and third place receive $50 and $25. [Olostep prize rules](https://hackathon.homingo.co.in/prizes#olostep)

- [x] Prepare a 33-second clip with the live district comparison, archived two-stage replay and the synthetic application staying open after a wrong receipt before a matching receipt verifies it. [Olostep evidence clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4)
- [x] Play the updated clip signed out and seek to the final district receipt. The exact link passed in desktop Chromium and a separate mobile-emulated context. [Olostep evidence clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) · [Earlier live district recording](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-olostep.mp4)
- [x] Prepare both captions and verify the actual Olostep account links. [Post drafts](olostep-post.md)
- [x] Publish the Olostep integration on X. The reopened post contained the active @olostep mention, a link to the technical evidence, and the native 33-second demonstration. [Published entry](https://x.com/Jay123lol1/status/2128782407453282723)

### Cyberwave

Sign up with your email through the Hack Days link, use Cyberwave in the project, and submit in the participant dashboard. The signup offers 50 credits worth €50 and the best-use winner receives 100 credits worth €100. [Cyberwave prize and signup link](https://hackathon.homingo.co.in/prizes#cyberwave)

- [x] Verify an authenticated Cyberwave read on the hosted practice twin and reopen the saved observation. The provider returned empty history and the desk displayed an unknown connection state with a successful-read time. [Hosted observation](cyberwave.md#hosted-observation)
- [x] Exercise a restart and an outage with simulated provider responses. The tests check scoped saved evidence and inspect both appointment stores for changes. [Equipment evidence tests](../test/equipment-evidence.test.mjs)
- [ ] Confirm the signup used the Hack Days referral and include the integration in the dashboard entry. [Cyberwave prize and signup link](https://hackathon.homingo.co.in/prizes#cyberwave)
- [ ] Capture a matching live connection event if the provider persists one. The labeled replay demonstrates the disconnect path. [Cyberwave setup](cyberwave.md)

### Keploy

Registered entrants qualify for the top-three gold, silver and bronze badges by starring the official repository and completing the ordinary entry. [Keploy badge rules](https://hackathon.homingo.co.in/prizes#keploy)

- [x] Confirm Homingo's signed-in dashboard shows the Keploy star as verified. [Participant dashboard](https://hackathon.homingo.co.in/me) · [Official repository](https://github.com/keploy/keploy)
- [x] Submit the public project from the participant dashboard during the entry window. Homingo displayed both the verified star and the accepted project. [Participant dashboard](https://hackathon.homingo.co.in/me)

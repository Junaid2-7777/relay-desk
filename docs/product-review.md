# Relay Desk: independent product and usability review

**Date:** December 4, 2026 · **Source revision:** [`6cb06d5`](https://github.com/Junaid2-7777/relay-desk/commit/6cb06d59a52f473e3362621dcd265ee8d031eff3)
**Scope:** [public website](https://relay-desk-site.vercel.app/), the interactive homepage, [hosted practice desk](https://relay-desk-site.vercel.app/practice/), [walkthrough](https://relay-desk-site.vercel.app/walkthrough/), the locally runnable private and practice desks, and the repository's documentation and evidence. No real accounts, personal data, communications, bookings or payments were used.

## Verdict

**Relay Desk has a real product idea: keep track of things that someone else owes you, and do not close them on the strength of a promise.** A task manager can remind me to check a refund. Relay's better question is whether I saw the credit for **this** return, and if I did not, what I should do next. That distinction carries over to reimbursements, repairs, document requests and appointments. It is the product, not just a detail in the refund demo.

The website and the practice simulator communicate this unusually well once a visitor clicks through a case. The weakest point is the transition from **“I understand it”** to **“I can use this for my own problem.”** The public website offers multiple ways to explore other people's sample records, but no way to start your own sample note. The private desk accepts real notes without accounts, yet it requires a local developer setup and generally relies on the user to come back and check. The richer actions shown in practice are mostly not capabilities available to a private errand.

**My recommendation:** make “things you're waiting on” the category; lead with one refund example, then let the visitor try their own example. Follow that with a reminder or calendar handoff that works without a Node terminal staying open, if validated with users. Do not add more sponsor scenarios, payment permissions or agent features to fix the first-use gap.

| Surface | Reviewer rating | Why |
| --- | --- | --- |
| Website visual design | 4.5 / 5 | Distinctive identity; interactive receipt communicates better than a stock dashboard. |
| First-visit comprehension | 3.5 / 5 | Concrete refund example is clear. The words “leave the follow-up to Relay” do not distinguish tracking from doing. |
| Public demo usability | 4 / 5 for a preset case; 2 / 5 as a trial of your own errand | Low-friction and convincing inside the case; no bring-your-own note and several similar routes into a demo. |
| Private desk usability after setup | 3.5 / 5 | Useful original note, check date, history and local export. Returning navigation works; generic intake and the expectation of reminders need work. |
| Accessibility and resilience | 3.5 / 5 on the checks performed | Good semantics, keyboard work and tested reflow. One source-recovery browser assertion timed out under concurrent runs, then passed in isolation and in a full sequential rerun. No full assistive-technology audit. |
| Everyday usefulness as shipped | 3 / 5 | Better than scattered notes for multi-step waiting; high setup friction and no verified background return loop limit who will adopt it. |
| Breadth of underlying idea | 4 / 5 | Strong beyond refunds when proof and a next check both matter. Breadth is a product hypothesis, not established demand. |

These are one reviewer's judgments, not participant scores, usability percentiles or a prediction of hackathon placement.

## 1. What a new visitor actually gets

| Where | What it is today | What a new visitor might think it is |
| --- | --- | --- |
| Homepage | Product explanation, three interactive examples, evidence and installation links. | A hosted personal assistant they can start using. |
| Hosted practice desk | A static build of rehearsed outcomes with preset synthetic controls. Reloading clears the session. It is intentionally not a hosted copy of the private application. | The “full” app, because the homepage calls it the full practice desk. |
| Walkthrough | Illustrated, searchable documentation with eleven chapters and shareable steps. | A guided interactive product trial rather than a guide with screenshots. |
| Local private desk | A local SQLite tracker for notes, check dates, drafts, updates, your own resolution reports, and export/restore. | A reminder service that notices the due date with the desk closed or checks the vendor for you. |
| Local practice desk | Runnable simulator with warm/cold synthetic households, controlled side effects, receipt matching, and optional designated source/planner experiments. | A way to connect arbitrary real accounts and carry out the same actions. |

The distinction is documented; the problem is **placement and timing**, not absence of documentation. A visitor should understand it before clicking a demo or typing a first note, not after reading the architecture. Suggested labels:

- Homepage hero: **“Keep track of what you're waiting on.”** Subhead: “Save a refund, repair or reply you’re waiting for. Pick when to check again and keep a record of what actually happened.”
- Demo CTA: **“Try a sample refund.”** Show **“Demo • sample records only”** on the card, not only below it. For the standalone replay, use **“Try all sample cases.”**
- Real-product CTA: **“Use the private desk on your computer”** with “Requires Node.js 24+; no account or connections needed.” Keep **“View the walkthrough”** a secondary link.
- In the private date picker: **“Shows as due when you open Relay. No notification is sent.”** Replace this text only after a reminder channel is genuinely available.
- At the bottom of a preset case: **“You saw Relay reject the wrong credit. Next: try your own sample note.”** Today that link can go straight to the correct walkthrough chapter; a sandbox would make it much better.

## 2. Website, brand and demo

**What works.** The paper and carbon style is memorable without making the interface look like a generic AI landing page. The shop's promise, expected amount, return reference and a different return's credit tell a story visually. Using an actual interactive receipt in the hero is stronger than adding an explainer video above the fold. In the live homepage, a same-amount credit did not close the case, then a matching credit did; the status changed visibly and the receipt explained why. The practice page shows the old bill amount, new amount, payee, revision and limit together instead of forcing the reader to infer the meaning of “Approve ₹1,180 once.” The walkthrough's lamp card is also an effective miniature product explanation: your note, next check, and what closes it.

**Where visitors may hesitate.** “Try the demo,” “Take the walkthrough,” the three hero tabs, “Guide to this case,” and “Open full practice desk” ask the visitor to pick several routes before they know how the surfaces differ. At 390 CSS pixels, the hero copy and controls fit, but the caption carrying “Synthetic practice records” was below the first 844px viewport while the refund's check button was already visible. The top mobile area still has two rows of navigation before the headline. Put the synthetic label next to the receipt header and consider hiding secondary destinations behind a single “Explore” disclosure on narrow screens. Keep the immediate refund interaction. Illustrations and motion should reinforce state changes, not compete with them.

**What I would put on the public landing page.** One real-life promise, a clearly fake example where the wrong proof fails, one “try yours without connecting anything” bridge, and then the install link. Keep the bill as an optional second example of control. Move scholarship, company lookup and the equipment twin below the fold to an “Experiments and judging evidence” area. They are credible engineering examples, but their presence alongside refunds in the first card makes the product look like a collection of integrations rather than one way to manage waiting.

**Practice desk.** The cross-case page is coherent, but the beginning state is already populated. For billing, separate approval, payment acceptance and settlement are strengths. I observed the synthetic approval advance to a payment check and then to a distinct matching-settlement control. The archived scholarship notice also led to a different, scoped district-receipt check; the public notice did not claim that the specific application was approved. For people not testing the permission model, offer a default “Show me one example” path with an end and a useful next action. At 320px the cards reflowed without horizontal overflow; at 1280px the two main cases sit side by side, which helps compare them.

**Walkthrough.** The guide is better than a PDF manual: the eleven chapters search, the “backup” query surfaces the right chapter, and generated step links and the illustrated first step are useful for support. The three “ways to use” links are the clearest explanation of the product's modes; reuse that language outside the guide. Eleven chapters are appropriate as a reference, but not as onboarding. The page's chapter content is long: the local 390px render was about 15,000 CSS pixels tall. Keep a three-step “first errand” path and preserve the deep reference beneath it. Avoid forcing someone to understand permission scopes, sponsor datasets or n8n before learning to save and revisit a note.

## 3. Private app: a new errand, then a return visit

I started with a blank private desk and a new synthetic case beyond the built-in examples: an apartment manager promised to fix a leak; check again after the weekend. The app accepted it without a credential or reference number. The review form suggested the full note as the goal and left the date blank. That is safer than silently inventing a date, but it also makes the two-step review feel like typing the same thing twice. I supplied a shorter goal and selected Monday, December 7. On reopening the desk on that test date, the saved card appeared as **“Check today.”** An update saying the repair was only scheduled could move the next check to December 8 without closing the case. In the due-only view, the card disappeared when the check moved to tomorrow; the desk announced that the update was saved and showed zero matching rows. Clearing the filter recovered the card and its update. A “View rescheduled errand” shortcut would make this expected behavior less surprising. I then recorded a synthetic observation, exported the record (its evidence source was explicitly the user), and reopened it. This translates the core workflow to another domain without a new integration.

| Step | Good | Improvement |
| --- | --- | --- |
| Start | Plain language, one textarea, no forced signup or email connection. The private workspace does not need fake evidence to accept a note. | Offer a visible, editable example with a second non-refund example. Explicitly distinguish “Relay will help track it” from “Relay will call or check for me.” |
| Review | Editable goal and date; inspectable original note. Unknown dates can stay unknown. | Keep `Save errand` primary and reserve the second step for uncertain interpretations, changes to a date, or a proposed external action. At minimum, explain that “after the weekend” was not converted and offer Monday as an unselected suggestion, not a hidden default. |
| Return | Due list, filter and search make a second visit meaningful. Showing the original note protects against ambiguous titles. | Put **“What's next”** on the card even when there is no external source, e.g., “Ask the manager if the leak was fixed.” First-use affordances should not dominate a populated returning screen. |
| Record evidence or adjust | A progress update is not a resolution. The next date and history matter more than another “done” toggle. | “Your follow-up updates” is a sensible label, but easy to miss between a collapsed note and several task actions. Add an explicit **“Record what happened”** primary action and keep secondary history, draft, edit and stop actions under a predictable hierarchy. |
| Resolve or reopen | A personal report is distinguished from independently verified provider evidence. Wrong closure is reversible without rewriting history. | Put the source of closure in plain language beside the badge: “You marked this resolved” / “Matched to a receipt”; expose an easy way to correct the last action. |
| Backup and restore | JSON export and preview-before-restore are meaningful ownership features; duplicates can be seen without adding them twice. | “Plain-text backup” should warn before download that it includes note and draft text. Make ownership, where data lives, moving to a new machine, retaining records and how to remove them easy to find. Export is not sync or encryption. |

At 390px the blank private app is readable and can be used. It still feels like a desktop tool ported into a narrow browser, not an app a person can conveniently open after a call: it takes most of the first screen to get from the workspace heading through the note form. A phone-sized layout running on a laptop is not proof of a usable installation flow on a physical phone. A LAN URL or a public server is not a fix for distribution; the current server is a local private app, not an authenticated multi-user service.

## 4. Less niche without becoming a generic to-do list

Start with one class of problem: **a third party owes an outcome, someone needs to check again, and there is a meaningful difference between progress and completion.** Neither “any personal errand” nor “AI assistant for everything” explains why another app deserves attention. Avoid primarily self-owned tasks like “study for the exam” or “buy groceries”; someone's normal task app already solves them.

| Potential first audience | Example | What the current private desk can do | What would materially improve it |
| --- | --- | --- | --- |
| Online shoppers and consumers | Return a purchase; the merchant says a refund is coming. | Keep the exact promise, date, updates and user-reported outcome. | Save an order/reference or link and hand the next check to a calendar. Make the expected match explicit. |
| Renters and households | Track a promised repair, deposit return or missed callback. | Save a note, revisit it, collect updates and record completion. This worked for the synthetic repair. | Add a small “waiting on” field and attach the agreed date or reference. No property-management integration needed for a first trial. |
| Students and applicants | Wait for a transcript, reference, internship reply or registration confirmation. | Capture one errand and next check without account access. | Show statuses for “requested,” “replied” and “received”; separate an official deadline from a user-selected check. |
| Freelancers and small teams | Follow up on an invoice or client approval. | A person can track it manually. | Distinguish acknowledgement, approval and settled payment; sharing and handoff would be separate products to validate. |
| Caregivers and healthcare admins | Wait for an appointment callback. | Generic note works, but sensitive records are not appropriate in a browser trial. | Do not lead with this use case or request medical information. Validate privacy, consent and data lifecycle before adding such workflows. |

**Suggested common model:** what I’m waiting for → who can act → next check → what counts as done → last meaningful update → evidence and its source. Allow most fields to stay empty. Keep an errand in this model even when no provider can be connected. Pick defaults based on the case, not a mandatory taxonomy. Offer four examples (“refund,” “repair,” “reply,” “document”) and an open note, rather than four separate products.

**Why not use an existing tool?** [Gmail snooze](https://support.google.com/mail/answer/7622010/) already brings a single thread back; [Google Tasks](https://support.google.com/tasks/answer/9920317) turns an email into a task; [Todoist](https://www.todoist.com/help/todoist/features/introduction-to-reminders-9PezfU) already handles reminders. If the errand is one email and one reminder, use an existing tool. Relay earns its place when the promise is in one place, the proof is in another, and there may be multiple attempts before it can close. The first experiment is whether that happens often enough to justify opening another workspace. I would not market the prototype as saving time until that is measured.

## 5. Trust, reliability and evidence

- **Keep proof matching central.** The wrong-credit case is more convincing than a successful refund alone because it demonstrates what Relay will not mistakenly call complete. Preserve the original note, the latest successful check, and the reason the outcome remains open. Do not merge “unavailable,” “not yet confirmed” and “failed.”
- **Keep permission context attached to actions.** The one-time bill review is good UX because it uses the specific amount and invoice revision, not a generic Allow button. Place the scope beside the action and make the denial path as visible as the approval path. “Leave unpaid” should leave the next sensible follow-up, rather than ending the flow silently.
- **Label every evidence tier near the result.** Private resolution is a user's report. The hosted refund and bill are derived from synthetic ledger records. The public notices are archived source material in the ordinary replay; the sample district receipt is synthetic. The documented earlier live public-source runs and n8n rehearsals do not turn the simulation into a live service. No live tool connections were used in this review.
- **Separate usability from correctness.** The website’s pitch metric is not a customer metric: “seven lookups to one check” is a matched scripted warm morning, not seven chores saved, a 7× speed-up, or validation of onboarding. The notice benchmark tests authored inputs, not every publisher. The planner's two published authored rehearsals were 9/12 and 10/12 on initial interpretation and 12/12 after scripted review. The latter numbers describe recovery in those fixtures, not automatic accuracy on novel cases.
- **Data lifecycle is part of the product.** The private app stores data locally in SQLite; an export is plain text; a Vercel practice replay is intentionally separate. Before adding outbound capture or sync, state which data leaves the device, who can access it, what happens on revoke, how a person can remove it, and how the product reports delayed or uncertain reads. No security guarantee is implied by this product review.
- **Polish is useful when it supports a task.** Text labels accompany colour-coded states, and support material includes skip links, reduced motion, screenshot enlargement and keyboard considerations. The tested pages reflowed at 320, 390 and 1280 CSS pixels; the local walkthrough suite exercised 200% text, keyboard navigation and script-free reading. This does not establish full WCAG conformance, physical-device usability, Safari behavior, or screen-reader quality. Manually check tab focus and live announcements with VoiceOver/TalkBack or NVDA before claiming them.

## 6. What I would ship next

| Priority | Change | Acceptance test |
| --- | --- | --- |
| P0 | Clarify the homepage/demo/private split and the meaning of a check date. | Asked before using the repo, 4 of 5 new participants can say what the demo can do, where their own note would live, and whether Relay contacts them automatically today. |
| P0 | Build a browser-only “try your own sample” path. | A visitor can type a fictional repair, edit goal/date, save, simulate tomorrow, log an update and see it remain open, all without GitHub, Node, credentials or external calls. Tell visitors not to paste sensitive info. Do not market session-only data as durable. |
| P1 | Make the returning desk earn its place. | Users can find today's check, tell a promised action from a verified outcome, record one update and schedule the next check without facilitator help. Test action labels and order before adding features. |
| P1 | Pilot a reliable path back. | Start with a user-initiated calendar export or equivalent; state explicitly what Relay will not send. Verify time zone, date edits, duplicate prevention and cancellation semantics. Only ship active reminders when there is an owned scheduler, visible delivery state and opt-out. |
| P1 | Widen context without increasing permissions. | Reuse the same model for repair, reimbursement and document examples. User can add a safe reference/link and a short completion rule without a special setup screen. |
| P2 | Pilot one consented read after interviews. | Choose the most repeated real chore, not the most interesting sponsor API. Show an independently observed result, a mismatch that stays open, an unavailable source, revocation and a previously successful check. Prefer one read or one user-selected source over full inbox access; keep auto-payment out of the pilot. |
| P2 | Turn evidence into an evaluation with an outside baseline. | Compare against each person's usual reminder/note flow on matched tasks. Publish denominators and misses; do not hide cases that require outside tools or facilitator rescue. |
| P2 | Recheck source-recovery browser behavior and consolidate docs. | Watch the scholarship-source recovery test under parallel load; it passed a separate rerun, so no product defect is established. Keep separate “Get started,” “Product review,” “Verify” and “Hackathon/sponsor evidence” routes. |

**Suggested go/no-go study.** Recruit five people who recently chased a refund, repair, document or reply; at least two must primarily work from a phone. Give them one familiar case and one unfamiliar case without telling them which buttons to use. Counterbalance which tool they try first; let them decline connections. Ask them to return later (or advance the test clock), identify the next action, reject a progress-only update and close on the right outcome. Record unaided starts, setup abandonment, false closures, missed returns, active time, number of lookups, and whether people thought they would be notified. Use the existing [participant worksheet](participant-session.md) where it fits. An exploratory target is at least four of five completing the return unassisted and zero false closures on the deliberate wrong-evidence case; report the actual counts and the limits of a five-person study. Then ask whether they’d choose it for a real repeat errand, and follow up after a week rather than counting polite feedback as demand.

**Not next:** a broad agent marketplace, many simultaneous provider integrations, an everything inbox, operational payment write access, or a UI redesign that discards the receipt language. The existing visual style and boundary between promise and proof are assets. Improve distribution and returning value before adding breadth.

## 7. Verification and boundaries

| Check | Result |
| --- | --- |
| Live homepage, hosted practice, walkthrough | Opened in Chrome. Homepage rejected a same-amount credit for another return and then verified the matching credit. Hosted practice showed the distinct bill settlement step and the distinction between an archived deadline and an application receipt. Walkthrough chapter search found backups. |
| Local website and app | Built the site with `node website/build.mjs`; started the preview and private server. At 320, 390 and 1280 CSS pixels, the home, walkthrough, hosted-practice preview and empty local desk rendered without horizontal overflow or page exceptions in the tested state. This was Chromium on Linux, not a measured production performance run. |
| Independent private journey | 390px Chromium: captured the unrecognized repair note, entered a check date, advanced the clock, reopened, rescheduled via an update, cleared the due-only filter, recorded a manual resolution, exported and verified the backup, then reopened the errand. |
| `npm test` and `npm run evaluate` | Each reported **301/301 passing** on Node 24.22.3. They overlap; do not count this as 602 distinct checks. |
| `npm run check:browser` | **17/17** on the sequential rerun. The first concurrent run was 16/17 with one timeout waiting for a scholarship source retry control; the individual retry and the sequential run both passed. The test environment used a packaged Chromium executable after the standard Playwright download was blocked there. |
| `node website/check-lab.mjs`, `node website/check-walkthrough.mjs`, `node hosted/check.mjs` against the local practice preview | Passed. Coverage includes keyboard paths, desktop and phone widths, reduced motion, both bill choices, exact synthetic receipts, reset, and public-demo replay with no external requests in the test. |
| `npm run benchmark:notices` | **12/12 authored fixtures** passed with no unsupported dates and no live provider calls. |
| `npm run compare:morning` and `npm run compare:planners` | Scripted morning parity passed at the common cutoff. The offline planner comparison reproduced **5/12** initial fixed-rule matches versus **12/12** recorded responses, and all 12 fixture outcomes in both arms after scripted review. Recorded responses are not a fresh model run. |
| Not verified | Live n8n, new live reads from sponsors, real merchant/payment/calendar/issuer operations, physical mobile devices, formal accessibility compliance, production speed under a defined network, people other than the reviewer, market demand, reliability of future reminders, or behavior on current Windows/macOS. |

Further reading: [product brief](../PRODUCT.md), [December 2 engineering audit](project-audit.md), [architecture](architecture.md), [verification instructions](verification.md), [evaluation and live rehearsals](evaluation.md), [private backup format](private-export.md), [hosted replay implementation](../hosted/README.md), and [website build](../website/README.md). This review is a new product assessment, not a replacement for the earlier engineering audit.

**Bottom line:** the hard part of the demo is already persuasive: Relay knows when not to call something done. The next hard part is simpler to say and more important to prove: someone can start their own small follow-up, come back to it at the right time, and know exactly what remains unresolved.

---

## Second pass: what happens after the first good demo?

**Date:** December 4, 2026 · **Reviewed revision:** [`b0f409a`](https://github.com/Junaid2-7777/relay-desk/commit/b0f409a5e75cd949c6e98559531789e1ed541470)

The first pass asked whether a stranger can understand Relay and complete one new errand. This pass asked whether Relay would still be useful after that person had six errands, came back in another time zone, lost a request, or needed to find something they learned last week. It also looked at the website under a slow connection and when the demo data did not load. This is a second set of observations, not a change to the original assessment or new evidence of customer demand.

**Revised verdict:** I still like the distinction between “they said they would” and “it happened.” What moved up my list is the **returning desk**, not another public example. A no-install sandbox will help people understand Relay, but a real user needs to trust that “today” means their today, and that details recorded after the first note are findable. Fix those before asking people to rely on a check-date reminder. The static demo is already good enough to explain the idea.

### A. Six errands expose a different job than one

I filled a fresh private desk at 390 CSS pixels with a deposit refund, a library application, an invoice, a transcript, a courier callback and a repair. Their dates deliberately spanned overdue, today, later and unset. I used fictional notes and references only.

| Question | What I observed | Why it matters |
| --- | --- | --- |
| Can I tell what needs attention without opening each card? | The desk gives separate counts for today, overdue and no date. I could filter down to due/overdue without opening any cards, and dates were written out rather than expressed only through color. | This is genuinely faster than scanning six notes. It is the piece of the returning workflow worth keeping. |
| Does “today” agree with my calendar? | At **2026-12-04 19:00 UTC**, the Los Angeles browser was still on **December 4**. Relay called the **December 5** deposit check “Check today” and labeled a **December 4** item overdue. The server uses the Kolkata calendar for private desk dates. | Fine for a clearly India-only desk, misleading if the product claims to work for everyone. Label the current time zone beside the date now. Before broader use, set a desk time zone explicitly, with a browser-derived default the person can change. Do not reinterpret already saved calendar dates as UTC instants. |
| Is the right item at the top? | I saved the December 5 check after the December 1 and 4 checks. The due view still showed December 1, December 4, then December 5. Code inspection confirmed the cards are ordered by priority and check date, not just newest-saved. | Keep the existing sort and make its useful rule visible. A 'Needs a check' heading or small due grouping could make the default order easier to scan at ten or twenty records. Do not replace a dated order with an opaque AI priority score. |
| Can I find what I learned later? | I added `RF-87201` in a follow-up update. Searching that exact reference yielded **0 of 6**; searching “atlas deposit” found the card. Uppercase “CAFÉ” found the original note, while “CAFE” did not. | Full-text retrieval over follow-up updates is more valuable here than AI search. Include the exact reference an operator gives on the second phone call; show a short “Matched in an update” snippet. Diacritic-insensitive matching can wait behind reference and update lookup. Search saved drafts separately or not at all by default so a long draft cannot bury the actual match. |
| Do two open tabs agree? | I changed the deposit check from December 5 to December 6 in a second tab. The first tab still reported one item due today until I reloaded; on reload the count moved to zero. | A conflict-safe write and a fresh-looking read are different things. On return to a tab, refresh records without interrupting a dirty edit, or show a visible “Refresh desk” cue. Retain the existing conflict safeguards; don't poll by blindly rebuilding open forms. |
| Can I take my work somewhere else? | A downloaded backup carried all six records and the new update into a separate empty local database. The restore preview left the choice to me; the restored update was visible afterward. Previewing the same file again identified all six existing records and offered nothing new to add. The file included the reference as readable text. | This is real portability and recovers history, not just a list of titles. Make “backup, not sync; contains your notes in plain text” visible at the point of download. Keep it separate from a single lightweight calendar handoff. |

**A failed save did not discard my work.** I interrupted one follow-up save before it reached the local server. The desk said it could not be reached and left the text in the editor. A normal retry saved it, and the entry survived restore. Keep this recovery path when changing how cards refresh. This tested a request that never reached the server, not a lost response after a commit.

Source cross-checks: [check order](../shared/brief-order.mjs), [filter and search](../shared/private-portfolio.mjs), [saved-order query and calendar day](../src/desk.mjs), [foreground clock refresh](../public/private-clock.mjs), and [backup rules](private-export.md). For wider audience testing, use two checks around a local midnight, at least one time zone whose date is different from Kolkata, and a switch between tabs with an unsaved update. Test the same selected date after reload and after restore; a correct label on the initial render alone is not enough.

### B. The product should earn the word “assistant”

I tried twelve synthetic first-note variants directly against [the private intake rule](../src/intake.mjs), with Friday, December 4 as the desk date. It filled the intended date in **four of seven** examples with a clear check request by the reviewer’s rubric. It left dates empty in the other three, including “Check again in 3 days,” “Check next Friday,” and “Check on 10 December.” “Next Friday” is a judgment call across dialects; it is not a claim the product should silently choose the reviewer’s date. All five samples I marked as cases to leave for the user stayed blank: a third party's stated deadline, a quoted instruction, two alternate days, “after the weekend,” and a request to send an email rather than to check. This is a small authored diagnostic, not a model comparison, and it does not measure safety beyond those inputs.

**What I would change:** Keep raw capture more reliable than interpretation. Put an editable **next check** and optional **done when** beside the note. When Relay recognizes an unambiguous date, present it as an editable suggestion; when it does not, keep the original wording next to the optional picker. If a date is absent, make “Save without a date” honest and easy. A person saying “the merchant says Friday” should not accidentally get a Friday check they did not ask for. A note about a callback is not permission to send an email. Do not add an LLM just to handle “in 3 days.”

There is an important difference between the hosted evidence demos and an actual private version of the same errand. The receipt example **compares** two references and protects against bad closure. The private desk primarily **records** what I conclude. On a real private card, a person can report their own outcome. Unless a scoped source was actually checked, use “Reported by you,” not “Verified,” and do not imply the app matched a reference. Give me an optional field for the thing I am waiting to see, then put it beside **Mark resolved**. That makes the private product carry the strongest idea from the demo even before any integrations are shipped.

A template for a deposit could be “Done when the credit for return A100 appears, not when support replies.” For a document it could be “Done when I receive the transcript file, not when the office says it’s ready.” A message draft can help a user follow up manually, but that is not a sent message. Likewise, “Check next week” is not a scheduled external action. These distinctions should be visible on the card itself.

### C. The public website succeeds in the happy path; the entry routes need more discipline

**Recovery.** I returned a temporary error for the local build’s synthetic demo data. The homepage showed “The demo is unavailable,” offered **Try again**, and returned keyboard focus to the receipt when the retry worked. The practice route provided accurate failure text, but asked for a full reload instead of offering an in-place retry. With JavaScript disabled, that route simultaneously said “Enable JavaScript” and “Opening the practice household…”. The homepage still had its initial refund state and a clear JavaScript note. The walkthrough remained readable. Keep the homepage recovery behavior; give the standalone practice desk the same retry and a link to the noninteractive example. If scripts cannot run, do not show a spinner or an ongoing status that can never finish.

**Cost of the first view.** Fresh 390 × 844 Chromium contexts loaded the local preview from an empty cache with the network protocol set to 150 ms latency and 200,000 bytes/s downstream. Summed encoded document and requested asset bodies through network idle were about **249 KiB home, 26 KiB practice, and 321 KiB walkthrough**. These are local preview payload samples, not production transfer measurements or timings. The two shared fonts together weighed about **110 KiB**, more than the homepage's two phone artwork files combined in this run. The small phone crops and a small evidence JSON are already good choices. Try a fallback-at-first-paint experiment or a font subset before trading away the visual identity. Recheck actual usability on a physical midrange phone and collect a cold-load timing distribution before setting a performance claim.

**Accessibility.** axe-core 4.14.1 reported no violations for the chosen WCAG A/AA tags in four sampled states: initial home, initial hosted-practice preview, walkthrough, and a populated private desk. It left contrast checks for manual inspection (31, 3, 7 and 6 nodes respectively); that is not “passed WCAG.” Prioritize text on photographic/gradient backgrounds and focus indicators on receipt buttons. Then check announcements during error, recovery, filter changes and resolution with a real screen reader. I did not run one or test physical devices in this pass.

**Make the intended route obvious.** A homepage visitor should either play a sample receipt or start a fictional errand. A judge can still open the long guide and verification material, but those should not be competing first steps. If the public demo is broken, the illustrated refund sequence should stay reachable in one click. If a visitor wants to record a real case, show the actual private runtime requirements before they click away. The mark and receipt style do not need a redesign to make these lanes readable.

### D. Who would keep this, and what would make me change my mind?

I would recruit **people who recently chased a refund, a repair or an official document**. I would not market to “everyone with tasks.” A legitimate alternative is a note with four fields (waiting for / check again / proof I need / latest update) and a calendar event. Give that comparison the same dates, documents and reminder capability as Relay. If a simple note works just as well, the differentiator has not been proved. A new demo case or a faster model will not settle that.

Run the same task twice, counterbalanced, using two matched story variants. Start with three open follow-ups and give the person two distractions: an acknowledgment that is not completion and a true-looking receipt for the wrong case. Later, give them a new reference that only appears in an update and ask them to resume without help. Record whether they returned, chose the right next action, found the updated reference, and closed only the right item. Count time actively spent as well as time from the first note to a correct result. End with **“Which tool would you use for the next real case, and why?”** Avoid collecting real case content for this initial study.

My decision rule for a small pilot: keep building if the desk visibly improves correct closure or makes a second check meaningfully easier *without* adding setup abandonment. If people repeatedly like the receipt demo but prefer their existing notes after the second session, narrow to one recurring follow-up where the proof check actually saves reading and work. Do not build inbox sync to compensate for an unproved core loop.

### E. What I would change first, in order

1. **Make the returning view accurate.** State what time zone a desk uses now; fix it before wider use. In the same slice, preserve the current date ordering and make update references searchable. Acceptance: calendar labels are correct at a local midnight on both sides of Kolkata; three due items retain date order regardless of save order; a known update reference finds the right card.
2. **Move the evidence idea into private cases.** Add optional “Done when” with an example and preserve “Reported by you” for manual completion. Acceptance: a participant knows why a reply is not enough, can find the new reference, and can close/reopen without losing their update or the original note.
3. **Make the website-to-first-errand handoff testable.** Put “Try a sample” and “Use on this computer” in separate lanes. Add one browser-only fictional note path with explicit disposal, not an invitation to paste real cases into the public demo. Give the standalone practice route an inline retry and a static fallback.
4. **Test a return path before creating one more integration.** An opt-in calendar handoff is enough for a pilot. Keep sensitive notes out of the default event; state that the exported copy will not sync when an errand changes. Measure whether it brings people back. Add a connected source only when real repeat use shows which read is worth requesting.

**Evidence boundaries.** Node 24.22.3 unit suite: **301/301 passed** on the reviewed checkout. Browser findings above were from independent scripted interactions on freshly built local HTML and a local private server, not a fresh production benchmark or a second round of user interviews. No real notes, accounts, credentials, outbound messages, payments, or provider checks were used. The changes listed here are recommendations, not changes shipped to the app.

---

## Third pass: does Relay take work off your hands?

**Date:** December 4, 2026 · **Reviewed revision:** [`c3a8728`](https://github.com/Junaid2-7777/relay-desk/commit/c3a8728)

The first two passes asked whether Relay makes sense and whether it holds up when someone comes back to a busy desk. This pass puts a tougher question to it: **what work would I no longer have to do compared with a decent note and a reminder?** I ran three fresh, fictional errands through the private app, repeated the repository's paired manual/automated rehearsal, and checked whether the product site explains the difference between what those two surfaces can do.

**Verdict:** Relay earns an advantage when it can read the right source and say, with evidence, why an errand is still open or done. The private app today mostly helps a person remember and record their own work. That is a useful workflow, but not yet a reason to switch from a well-kept note for a routine callback. I would build **one excellent follow-up on a specific outcome**, starting with a refund, before asking users to trust Relay with a broad set of errands. Use the stronger general idea in the positioning, but stay narrow about which actions the software can perform.

### A. What actually changed in three everyday follow-ups

I used a fresh SQLite desk in a phone-width Chromium viewport. I saved three cases with December 7 as their check date, advanced the clock, returned to all three, fed each a progress update that did not settle it, then came back to close or correct the case. For comparison, the plain-note alternative would have the same initial facts, the same check dates and access to the same fictional messages and receipts. This was a feature comparison with a scripted reviewer, not a timed comparison or a human trial of a specific calendar app.

| Case | What a plain note and calendar entry can already do | What the private app actually added | What it did not take off my hands |
| --- | --- | --- | --- |
| **₹850 refund for return `CD-18`**. The first ₹850 receipt was for `CD-81`. | Keep the expected reference and amount next to the date; bring the check back if a reminder was set. | A dated check, separate update history, an editable stock draft and reversible manual resolution. | It didn't compare the credit with the expected return. I deliberately saved the wrong reference under **Mark resolved** and the app accepted it as **Resolved by you**. Reopening preserved the mistake and the correction. |
| **Registrar transcript `TR-22`**. “Ready for dispatch” arrived without the file. | Keep a note and leave it open until the actual file arrives. | I could record “ready for dispatch,” move the check to December 8 and later record the file arriving without rewriting the original note. | It did not put “wait for the file” in a separate completion criterion or read the attachment. The title suggestion repeated the full note; the draft was a generic request with the task title appended. |
| **Building office callback**. A message said someone might call later. | Set another calendar reminder with the office's latest message. | The card stayed open after an update; I could choose a new date, and later mark it resolved without writing a report. | I still had to recognize that the message wasn't a callback, perform the follow-up and decide when to stop. On this one, a reminder with a short note is hard to beat. |

For all three, the check date already written in ISO form was carried into the review and the progress update could be saved alongside a new date. The proof descriptions above were part of the comparison scenario. They were **not** an existing structured field in the private UI. The empty callback resolution is not inherently a bug; closing something you no longer need to track is useful. But the app should not make “I no longer want to track this” read like “we checked and it happened.” Consider separate **Stop tracking** and **Report outcome** paths in the visible control hierarchy, and keep final status source labels explicit.

The draft test also points to an easy improvement. The refund template asked for issue date and a reference, but omitted the known original reference `CD-18`. The generic version produced “could you share an update on this?” followed by an internal action title. Put editable placeholders or explicitly confirmed fields in a first draft: which request, what evidence would settle it, and what response you are asking for. Keep it unsent. A template that saves rewriting is more valuable here than producing fluent but context-free prose.

### B. The benchmark measures fewer manual actions, not less total work

I reran [the comparison script](../scripts/compare-morning.mjs) with its built-in cold and warm data. The paired runs reconfirmed matched fixture inputs, authority and outcomes. They stop before any decision about the higher bill is taken.

| At the common cutoff | Manual | Relay, fixed rule | Product interpretation |
| --- | --- | --- | --- |
| Cold: calendar availability allowed; incoming credits declined | Two consent choices, one human lookup | Two consent choices, one desk check | A useful boundary test, not a measured convenience gain. Neither arm read the ledger or booked a visit. |
| Warm: declared standing permissions already set | Seven human source lookups, one slot choice, one booking submission, one calendar submission | One desk check; zero human source lookups | Meaningful batching **within this workflow**. Each arm surfaced one pending bill decision and recorded a booking and matching calendar entry. |
| Warm: provider-side reads counted by the fixture logs | Eight | Nine | Some work moved to software rather than disappearing. Source reads and human actions are separate measures; nine local reads do not tell us what a real API integration would cost or how long it would take. |
| Warm: payments committed | Zero | Zero | Stop the claim at the review checkpoint. This does not compare the experience of making or settling a payment. |

The scripts count an attention occasion as zero or one based on whether the run includes any actions. Both active arms therefore show one; that is bookkeeping within a single scripted session, not an interruption study. The warm result also excludes establishing standing permissions. A realistic pilot should charge the first-use setup cost and record exceptions, failed reads, repeated requests, permission changes and time spent checking Relay's own output. See the [participant worksheet](participant-session.md) for that distinction.

**Accurate pitch wording:** “In a synthetic morning with standing permissions already set, one Relay check replaced seven manual source lookups and separate appointment submissions. Both paths still surfaced the same bill decision.” Avoid “seven errands automated,” “seven interruptions saved,” “seven times faster,” or describing private notes as automatically checked.

### C. The website should show the capability boundary, not leave visitors to infer it

The landing page says **“Leave the follow-up to Relay.”** The strongest public interaction does live up to that phrase on its own terms: its matching check rejects the wrong synthetic ledger entry. The private desk accepts a user's report instead. Neither behavior is a flaw by itself. The risk is a visitor carrying their interpretation of one surface into the other, then assuming a real refund is being watched.

I would put this three-part legend immediately beside the demo, not below the fold:

- **Private desk:** “Track your own follow-ups. You check the source and report what happened.”
- **Practice demo:** “See how Relay checks sample evidence and pauses on a mismatch.”
- **Connected checks:** “Available only for the documented practice sources here. No real bank account, provider booking or payment is connected in this demo.”

Show two receipts next to each other: **Reported by you** and **Matched to a source**. Both should show exactly what happened and who supplied it; the latter should also show what reference matched. Keep “Source unavailable,” “No matching evidence found,” and “Not checked” distinct. That comparison teaches more about the product than another animated scene.

### D. A launch decision, not a feature wishlist

- **Choose repeat refund or reimbursement follow-up for the first user group.** The first useful version can work without account linking: capture the expected reference and amount, set a date, and let the person compare or report the evidence. If optional evidence is user-entered, call that out; a match between two typed fields is not bank verification. Compare that use case to a genuinely good note and reminder before expanding.
- **Measure two different wins.** First, do people close fewer wrong cases when both tools have the same evidence? Second, do they perform fewer manual lookups when Relay has a narrowly authorized read? Do not combine those arms or give Relay a provider connection the manual baseline cannot use. Report false closures, successful returns and work shifted into setup/review, not just total clicks.
- **Require a second successful session before investing in more automation.** Set up one short, counterbalanced trial that returns to the same type of problem on a different day. The decision includes two checks for everyone: find the latest reference without help, and say why the case is or isn’t settled. A user liking the sample demo or understanding the idea is not evidence they will keep a second workspace.
- **Make the best evidence easy to find today.** Link directly from the README and site to the sample that rejects a wrong credit; separately link to the precise benchmark cutoff and the private setup requirements. That is enough to explain the prototype without selling the future as the present.

**Verification scope:** Three new synthetic private cases, one intentional incorrect manual closure followed by reopening, fresh website and hosted builds, the repository’s scripted cold/warm comparison, and passing hosted, homepage and walkthrough browser checks. The hosted test rejected an unrelated credit before verifying the matching fixture and checked both bill choices without external requests. No new participant interviews, measured customer time savings, live provider operations, or actual notifications. Only this review was changed.

---

## Fourth pass: when can Relay say a refund is done?

**Date:** December 4, 2026 · **Reviewed revision:** [`a8f9368`](https://github.com/Junaid2-7777/relay-desk/commit/a8f9368)

The third pass argued that checking the right outcome is the reason to use Relay rather than a reminder. This pass tested that claim against three fresh, isolated copies of the local practice desk. I drove the actual refund check through the running app and compared its result with the fixture's underlying ledger and read log. This is a review of the product's evidence and next actions, not an audit of a real bank or payment provider.

**Verdict:** Keep the rule that refuses to close on a promise or an ambiguous credit. It is doing useful work. The gap is what the person learns when Relay refuses: two partial credits, two plausible credits, an unavailable ledger, and no matching credit are **four different situations** with different next actions. The prototype mostly gets “don't close” right. The next product slice should explain why it's still open, without claiming a stronger kind of proof than it has.

### A. What the current implementation actually does

The synthetic case expects **₹1,249** for one return. The checks below were performed against the same reviewed build with scoped fixture access; I used an isolated store for each group.

| Evidence or change | What happened in the practice desk | Product judgment |
| --- | --- | --- |
| Shop read allowed; ledger not allowed | The shop promise appeared, the refund stayed open, and the fixture logged only a shop read. | Correct. Say “Shop promised it; your account wasn’t checked,” not “Not received.” |
| Same amount for a different return, plus a matching but pending credit | Stayed open with no stored posted-credit receipt. | Correct. Keep the wrong reference out of this case; give the person a useful explanation without displaying unrelated account activity. |
| One distinct matching ₹500 posting, then a second distinct matching ₹749 posting | Stayed open after each check, with no recorded partial progress. Replacing the first fixture row with the same ID did not create a second row. | Conservative, but a person may keep chasing money they already observed. The current matcher looks for one full-value posting; it does not reconcile installments. That is a limit, not a false confirmation. |
| Two distinct same-reference, full-value posted candidates | Stayed open. After one fixture entry changed to pending, the next check verified the remaining exact posted match. | Correct to refuse arbitrary selection. Show “More than one possible credit; review the references” rather than treating it as if neither existed. Do not confuse distinct candidates with repeated delivery of the same entry. |
| Ledger temporarily unavailable | Stayed open. The ledger status became unavailable, the last successful timestamp stayed intact, and one retry was logged. A fresh check after recovery updated the success timestamp. | Good distinction in the data, and my 390px browser check confirmed that the main status stayed “Waiting for credit” while the expanded evidence panel showed “Unable to check this source” and the older successful timestamp. Put that difference near the main status so a failed check isn't mistaken for a confirmed negative. |
| Exact full-value credit observed; source later amended | The original check verified the refund. After changing that fixture record from posted to pending, a later check left the original receipt and timestamp unchanged and made **zero additional source reads**. | The app treats verified as terminal. Preserve the historical record, but label it “Matched on [date].” If a future production integration supports correction, make review or reopening deliberate; don't silently turn an old observation into a guarantee about the current balance. The fixture change is not a real reversal. |

Cross-checks: [matching and source authorization](../src/refund.mjs), [terminal refund check behavior](../src/desk.mjs), and [synthetic ledger](../src/refund-fixture.mjs). The full unit suite passed **301/301**. The independent local scenarios above are separate from that suite. No consumer account, bank API, live tracker, or real payment was used.

### B. The real-world refund has two kinds of evidence

A merchant's promise, a processor status, and money observed in the account are different. [Razorpay’s customer guide](https://razorpay.com/docs/payments/customers/customer-refunds) describes banking references such as ARN, RRN or UTR that a customer can take to their bank. A reference can make the refund traceable without showing it was received. [Stripe’s refund documentation](https://docs.stripe.com/refunds#refund-and-reversal) also describes multiple partial refunds and card reversals that remove the original charge rather than adding a separate credit. An ARN may be unavailable or inapplicable.

Don't make those states a fixed staircase. Someone might see the money without ever receiving a processor email. A processor notice may arrive after a partial credit. Store **what the processor or merchant reported** separately from **what the person saw in their account**. A typed reference is not an authenticated read, and an account observation entered by the user is still a user report. Record the expected amount and currency, original return or purchase reference, optional refund ID and optional typed trace reference separately. Don't ask for card numbers, account credentials or an entire statement to start.

Here's what I'd have the private desk communicate for a fictional ₹850 refund:

| What the person has | What Relay should say | Useful next action |
| --- | --- | --- |
| Merchant promise only | “Promised. No account result recorded.” | Save the promised date if known and choose your next check separately. |
| Processor trace reference for the correct refund | “Trace reference recorded. Receipt in your account not confirmed.” | Keep the reference ready; offer the official tracker or instructions for checking with the issuer. Do not operate the tracker on their behalf in this prototype. |
| User reports matching ₹350 | “You reported ₹350 received. ₹500 remains.” | Check for the remaining amount. Re-entering the same receipt must not change the total. |
| User reports a second distinct matching ₹500 | “You reported the full ₹850 received.” | Keep both entries visible and let the person correct either one. Never label this “Bank verified.” |
| Someone supplies a same-amount credit for another return | “This reference doesn't match.” | Show the expected reference, keep the errand open, and don't count that credit. |
| Processor reports a reversal, with a matching original charge removed according to the user | “You reported the original charge was reversed.” | Save that as an explicit outcome, not as a phantom credit. Absence of a charge alone isn't proof; if the user isn't sure, leave it unresolved. |

The **website** should demonstrate one of these less obvious cases, not add a long gallery. I would use “Refund traceable, still waiting to see the money” as the next beat after the existing wrong-credit demo. Then show either “You reported it” or “Matched to a source,” depending on the example. This extends the pitch without suggesting that Relay currently monitors visitors’ real accounts. Keep the live site’s existing sample workflow intact while testing the prototype separately.

### C. What would earn a broader rollout?

1. **Before the pilot, fix the return-day and update-search gaps.** The new ledger of observations won't help if the date is a day early or the person can't retrieve their reference when asked.
2. **Start with manual evidence, not account connections.** A refund template, one optional trace field and a short observation history are enough for a useful trial. Label unsupported and unresolved cases explicitly. It is better to defer automatic handling of reversals than to treat them as missing money forever or close them on insufficient evidence.
3. **Set correctness gates before counting clicks.** No wrong-reference, wrong-currency, repeated receipt, unavailable read or processor-only report may create a falsely settled result. Reopening or correcting an entry should restore the right outstanding amount. Check the promised date and the chosen follow-up date independently. Keep “Stop tracking” distinct from “Outcome observed.”
4. **Compare against two honest alternatives:** a dated waiting-list note and the processor’s own tracker where relevant. Give people equal starting evidence. Test one clean refund and one split or conflicting case, then have them return with one new piece of information. Record false closures, whether they know what to do next, and how much work they had to repeat. If people reliably prefer the provider tracker for single-provider refunds and Relay adds no advantage in mixed cases, keep the refund logic as a useful demo rather than building an integration business around it.

The opportunity is not “another app that shows refund status.” It's a place to keep the promise, reference, partial progress and next action together **without being told a case is closed before they know why**. This pass recommends changes; it does not ship them.

---

## Fifth pass: who owns a booking when plans change?

**Date:** December 4, 2026 · **Reviewed revision:** [`7f8873c`](https://github.com/Junaid2-7777/relay-desk/commit/7f8873cec967d09d18aaf5fb2392c50cfd45ba12)

The refund review tested whether Relay knows when a task is done. An appointment raises a different question: **something can be successfully booked and still need the person’s attention later.** I used the local practice desk in a 390px Chromium viewport and compared the visible visit cards with their synthetic provider reservation and calendar records. Each of the four scenarios started in its own fresh household with warm practice permissions. No real visit, calendar entry, or communication was made.

**Verdict:** The booking logic is more careful than the interface makes obvious. Relay can recover a lost reply without booking twice, preserve an already-booked visit when a conflicting event appears, and honor a person's decision to take over. But the main status sometimes describes the provider rather than the state the person cares about. **“Provider confirmed” can mean either “on your calendar” or “you still need to handle the calendar.”** Display those as separate facts and give ownership and the next action a consistent place on the card.

### A. Four ways the 3 p.m. appointment can go wrong

| Scenario | What I observed | What the person needs to see |
| --- | --- | --- |
| **Provider booked the visit, but the booking reply was lost** | The provider fixture already held one booking. The card said **“Waiting for a visit”** and explained further down that it was checking whether the provider booked it. The next manual check recovered the original booking and added one calendar entry. The provider log showed **one reservation attempt**. | **“Checking an existing booking request. Don’t book again yet.”** The user should not have to infer that a retry checks the original outcome rather than creating a new appointment. |
| **Booking confirmed; calendar write failed; a conflicting event then appeared** | The first card said **“Provider confirmed”** with **“The calendar entry is pending”** below. After the conflict, the headline became **“Visit booked · calendar conflict.”** Choosing **“Keep checking this time”** did not change either calendar commitment. After I moved the conflicting fixture event to start at 4 p.m., when the visit ended, another manual check added the original 3 p.m. booking exactly once. | **“Visit booked; not on your calendar. Check again after the overlap clears.”** If the update depends on a check or on current permission, keep that condition next to the action. |
| **Same conflict, but I chose “I’ll contact the provider”** | This choice did not contact the provider or add, move, or cancel anything. Once the overlap cleared, the next check left the booked visit intact and the calendar entry uncreated. The main headline returned to **“Provider confirmed”**; the manual handoff lived in the body text. | **“You’re handling this. Original booking still active.”** Give the person a clear way to tell Relay what the provider said, or explicitly resume checking. Don't interpret a newly free calendar as permission to undo their decision. |
| **Conflict appeared after both the booking and calendar entry were already confirmed** | A new check surfaced the conflict and preserved both the booking and its existing calendar entry, with no new write attempt. The card still offered wording about adding the appointment when the time freed up, although the entry was already there. The protected event’s title did not appear on the visit card. | **“Already on your calendar; it now overlaps another commitment.”** Here the problem is the overlap, not a missing calendar entry. Say what exists and don't suggest adding it again. |

A calendar collision is not a failed booking, and a confirmed booking isn't automatically a usable appointment. Show those facts side by side. The [walkthrough's visit chapter](https://relay-desk-site.vercel.app/walkthrough/#visits) already recognizes the two separate permissions; the card should teach this without requiring the walkthrough.

### B. Make the handoff explicit, not more autonomous

I would keep the existing control boundaries and reorganize the appointment card around three rows:

- **Provider:** “Confirmed for Tue, 3–4 p.m. IST” or “Checking whether the provider accepted the original request.”
- **Calendar:** “Not added,” “Added,” or “Added, but conflicts with a busy interval.” Show the overlap’s start **and end**, not a personal event title. A person needs both times to decide whether the collision matters.
- **Next step:** “Run a check again,” “You’re handling this with the provider,” or “Nothing else needed on the desk.” After a successful recheck, say what changed, e.g., “Added the original visit to your calendar. No new booking was made.”

**Keep checking this time** sounded potentially continuous to me. The behavior verified here was another press of **Check your errands**. Label the action **“Recheck the booked time when I run a check”** or pair the existing label with that sentence. Do not imply a scheduled notification or continuous watch that this run did not establish.

For the manual route, start with **Draft a rescheduling request** and **Record provider response**, not a “Reschedule” button. A draft can refer to the confirmed appointment and ask for alternatives without sharing a private calendar event. If the person asks Relay to act on one of those alternatives in a future version, ask for new authorization tied to the exact terms, then verify the provider’s change separately from updating the calendar. Removing an old calendar entry is not proof a provider cancelled a visit.

### C. What to show, build, and test next

For a demo or walkthrough, show three beats: **provider booked**, **calendar conflict surfaced**, **person keeps control**. Both calendar-present and calendar-absent versions are useful, but one interactive example is enough if it makes the distinction clear. Keep this as a second demonstration of Relay’s approach to evidence and permission; the refund workflow remains the better first consumer pilot. The built public practice route focuses on refunds, bills and scholarship checks; the appointment recovery observations here came from the local household, not a new hosted appointment feature.

Before adding real booking integrations, I'd require these acceptance checks:

1. Lost or delayed reply: never submit a second reservation until the original can be ruled out. The person can tell the difference between a pending outcome and a call to book again.
2. Existing calendar entry plus a late overlap: keep both commitments intact and offer only relevant actions. Read or display busy intervals, not private event titles.
3. Manual takeover: show who owns the next move and make it persist across a fresh check and re-open. No invisible rescheduling, confirmation, or calendar change.
4. Corrected calendar, expired access, or a materially altered booking: reconfirm scope before another write, show stale evidence as stale, and distinguish “Couldn’t check” from “No overlap found.”
5. Ask a new evaluator, without hints: “Is the visit still booked?”, “Is it already on the calendar?”, “Who has to act now?”, and “Will this run by itself?” Correct answers matter more than finishing the walkthrough.

**Verified:** Four independent synthetic browser runs, direct cross-checks against their practice provider and calendar records, a fresh website build, and **301/301** repository tests. No usability participants, background alerts, third-party calendar/booking integrations or real-world reliability claims. This is a review only; the app code is unchanged.

---

## Sixth pass: what does “Pay once” actually do?

**Date:** December 4, 2026 · **Reviewed revision:** [`bf1293d`](https://github.com/Junaid2-7777/relay-desk/commit/bf1293d)

The previous reviews split a refund promise from a posted credit, and a provider booking from a calendar entry. Here I tested the decision **before** money moves: what a one-time approval covers, what the person sees if it stops being valid, and what the payment button actually runs. I used freshly reset, synthetic households in the local 390px browser view and checked the visible bill card against the fixture’s payment and calendar records.

**Verdict:** The one-time approval is narrow, but the button runs more than the card suggests. **“Pay ₹1,180 once” also starts a whole-desk check** in the local practice app. In my test, that check retried and added an unrelated appointment to the practice calendar under its already-granted permissions. The bill approval did not grant calendar access. The issue is that the action’s visible label does not tell the person they are also running other errands. I would make the bill button bill-only, and leave the whole-desk batch behind its own explicit action.

### A. What I verified

The initial card showed City Electric, the ₹850 prior invoice, ₹1,180 under review, invoice revision 2, and the unchanged ₹900 standing limit. It offered **Pay ₹1,180 once** and **Leave unpaid**.

| Test | Result | What the card should make clearer |
| --- | --- | --- |
| **Same price, new revision.** The bill changed from revision 2 to revision 3 after approval but before the payment check. Both revisions asked for ₹1,180. | The previous approval was cleared and the fixture recorded **zero payment attempts**. Relay asked again. | The amount and button were visually familiar. Say **“Invoice updated from revision 2 to 3. Nothing was paid. Review the new invoice.”** Keep the exact terms visible; a repeated button alone can look like a failed click. |
| **Expired before use.** The check reached the app at the approval’s expiry. | The old approval did not apply. There were **zero payment attempts**, and revision 2 came back for review. The standing limit stayed ₹900. | Distinguish **“Approval expired; nothing paid”** from **“Invoice updated.”** A remaining approval window is especially useful when the person is told to check again. The practice allowance is 15 minutes; this is not a real-world grace-period recommendation. |
| **Biller committed a payment but its reply was lost.** | At first the card headline said **“Bill open”**; its body said it was checking whether payment went through. A manual recheck recovered the existing payment as accepted. An otherwise matching settlement for ₹0.01 less did not close it. The exact receipt did. The fixture recorded **one payment and one attempt** across all these checks. | Lead with **“Payment result uncertain. Check this payment; don’t pay again.”** Then show **“Accepted, waiting for settlement”** and finally **“Settled”** with the matching receipt. Do not send someone to the same payment CTA when they should be checking the first outcome. |
| **Leave unpaid; check again; publish another revision at the same price.** | **Leave unpaid** recorded the choice without starting another desk check. A check of the same invoice kept that decision. Revision 3 returned for review, still with zero payments. | Say **“Left this revision unpaid. Future revisions can come back for review.”** This is not a permanent rule against paying, and it is not a dismissal of new bills. |
| **Pay once while another authorized errand is pending.** | The bill click saved the approval and automatically started the entire desk check. With a separately authorized practice visit whose calendar entry was still pending, that same check recorded the bill’s payment **and** added the existing visit to the practice calendar. The refund source was checked too. | A narrow-looking CTA produced effects elsewhere on the desk. Do not make a person inspect older grants to understand the immediate scope of a button. Keep the general check useful, but make it a separate deliberate choice. |

For the approved-but-unprocessed state I paused the local check briefly to read the actual interface. It said **“One-time payment approved. Check your errands to apply it.”** while the browser had already started that check. Normally the intermediate copy may flash by. The implementation is closer to “approve and attempt now” than “approve now; click again to execute.” Pick one interaction and make its copy true even on a slow connection.

Source cross-checks: [the bill UI](../public/household.mjs), [the handoff from approval to desk check](../public/desk.mjs), [bill matching and reconciliation](../src/bill.mjs), and [approval timing](../shared/grant-time.mjs). The public practice replay keeps approval, acceptance and settlement as explicit steps; the runs above were against the local app, not that staged sequence.

### B. Smallest change I'd ship

1. **Scope the action before redesigning the card.** Keep **Pay this bill once** as a bill-only action if it submits immediately. If the product intentionally wants approval without submission, label it **Approve this exact bill** and use a distinct bill-only submission step. Do not launch a household batch from either control. Keep **Check your errands** for explicit review of the whole desk and explain that it can act under existing permissions.
2. **Return a reason and a next step.** Put the payee, currency, amount, invoice/revision and unchanged cap next to the decision. After it resolves, show one of: new terms/no payment; approval expired/no payment; checking the original attempt; accepted/pending settlement; settled. Only the first two should immediately offer a fresh approval. Keep the receipt/source visible in the latter states.
3. **Test scope apart from payment correctness.** In a rehearsal with an eligible visit waiting on its calendar entry and a refund waiting to be checked, a bill-only click should leave both other fixtures untouched. A subsequent explicit desk check can act on them under their own permissions. The test should also show that a same-amount revision can't reuse approval and that a lost reply can't cause a duplicate payment.
4. **Use the difference in the demo.** One rejected stale approval and one recovered lost reply tell a better story than a longer payment animation. Ask a new evaluator: “What can this button do now?”, “Did any money move?”, and “Would you press Pay again?” Score their first answers and keep those observations separate from scripted test results.

**Verified:** Five fresh local browser scenarios and source records, a fresh site build, and **301/301** passing repository tests on Node 24.22.3. No real bill, payment, account, or calendar was touched. The recommendations are not app changes.

---

## Seventh pass: does “private” give someone control over their data?

**Date:** December 4, 2026 · **Reviewed revision:** [`9c04f67`](https://github.com/Junaid2-7777/relay-desk/commit/9c04f67)

This pass looked at the life of a note after someone types it: what stays after they resolve or stop an errand, what a backup actually includes, and what happens if they restore an older copy. I used the local app at 390 CSS pixels with two fictional records. I checked the downloaded file itself and opened a synthetic practice desk pointed at the same disposable directory. This is a product privacy review of those flows, not a security audit or a guarantee about device, network, or cloud backups.

**Verdict:** Local storage and the deliberate restore preview are good foundations. What’s missing is a way to say **“I want Relay to forget this text,”** not just **“I don’t want to track it anymore.”** The difference matters most for the kind of follow-up someone might paste from an email, a bill, or a conversation with a provider.

### A. What stays, what travels, and what is missing

I saved a fictional note, a follow-up update, a local message draft and a resolution report. I reopened the record and stopped tracking it. Then I switched to the due-only view, which showed one unrelated card, and downloaded the backup.

| Action | Observed result | Product implication |
| --- | --- | --- |
| **Resolve, reopen, then stop tracking** | The stopped card disappeared from the due-only view. It was still a saved record, including both resolution decisions and the report text. | The history is useful and should survive a pause. But a person looking to remove an accidentally pasted detail has not done so by hiding the card or stopping tracking. Put “Keeps your note and history” next to **Stop tracking**. |
| **Download with one card showing** | The JSON contained **two errands**, including the hidden stopped card. I could read the exact original note, update, latest saved draft and resolution report in plain text without using Relay. | This is intentionally a complete backup, and the current hint does say “every saved errand.” The walkthrough also explicitly mentions hidden cards. The remaining risk is at the button: “Download all 2 private errands” would match what happens better than leaving the user to reconcile the filter and the fine print. |
| **Preview an older backup after editing one record** | The preview showed **0 to add, 1 already saved, and 1 use this desk’s version**. It did not offer a restore that would replace the edited record. | A strong default: importing an old file shouldn’t silently undo newer work. A plain sentence explaining which count means “not imported” would make this useful without reading the format docs. |
| **Open the practice desk using the same disposable data directory** | The practice desk showed its three synthetic errands, not the private records. It lacked the private export and restore controls. Returning to the private desk still showed both records. | The separation is real for this tested setup, not merely a visual filter. Keep it as a release check whenever adding new practice features. |
| **Look for a way to remove a saved record** | No delete or forget action was visible in the tested private workspace, and I found no supported per-errand deletion flow in the shipped UI or documentation. The persistent note and history were still exportable after stopping. | Make deliberate deletion possible before inviting people to paste sensitive details. Don’t advise wiping an entire data directory to fix one note. |

The browser made **zero observed external HTTP requests** from the tested private and ordinary practice workflows with no optional integrations enabled. This was an observation of those browser interactions, not an inspection of every process on the computer. I didn’t connect an account, use the optional n8n mode, or measure provider data retention.

### B. Say what “local” means at each boundary

The [private backup guide](private-export.md) is better than most: it names the fields, explicitly says the exported notes are readable, and explains the restore behavior. The [README](../README.md) points to the local database. The user interface should put the important consequences where someone chooses the action:

- **At the note field:** “Saved in the desk on this computer. Keep only what you need for the follow-up.” The app preserves the original words beyond the editable goal. Changing the goal isn’t the same as editing out something you pasted in the original note.
- **At export:** “All saved errands, including hidden and stopped items. This file is readable without Relay.” Don’t describe JSON as private once someone has downloaded it to a synced folder, attached it to email, or included it in another backup. The app cannot control those copies. If a user only wants to share one status, give them a separate summary that excludes the raw note and draft by default.
- **At restore:** “Adds missing errands; keeps this desk’s existing versions.” Preview before any write, preserve the current behavior, and avoid suggesting that a backup is a sync mechanism. A backup can contain something the person no longer wants on this computer.
- **At the mode switch:** Use distinct labels for **Private desk**, **Practice with local sample rules**, and **Practice with a connected planner**. The [n8n documentation](n8n.md) says clicking **Review errand** in that practice mode sends the note, the desk day, and fixture issuer identifiers and labels to n8n; the example forwards those fields to OpenAI. That happens at review, not after the person accepts the proposed plan. The existing note hint mentions n8n; I’d add a persistent “Use fictional text only” label before the first review and explain the documented downstream model. This is a documentation finding, not a fresh live traffic test.

### C. Separate pausing, deletion, and sharing before a real-data pilot

1. **Keep stop reversible.** It should stop follow-up work without removing history. Give a separate, clearly labeled **Delete this errand and its saved text** action with confirmation, then verify the record no longer appears in search, normal views or a new export. Treat undo and retention as an explicit decision; do not promise permanent erasure or removal from old backups.
2. **Support correction without losing useful context.** First let someone replace an accidentally pasted original note or remove a specific saved draft. Test whether the sensitive text persists anywhere the user can still read, export, or restore it. Tell them what the correction changes and what copies remain outside Relay.
3. **Keep full backup separate from sharing.** Full-fidelity backup is a strength. Add a shareable per-errand summary only if users need it. The default summary should have the title, state and next check, with history and evidence opt-in and visibly previewed.
4. **Run a comprehension check, not just an export test.** Give someone one stopped fictional errand and one open one. Ask which text a filtered export includes, how they would remove an accidental paste, and which mode can send a note outside the computer. Record their answers before opening the help page. A hidden setting or a technically correct README does not demonstrate that a person knows what will happen.

**Verification:** Real local browser controls, inspection of one synthetic JSON export and its older-copy restore preview, private/practice separation check, and **301/301** passing repository tests. No personal data, provider credentials, actual communications, or real accounts were used. The app was not changed.

---

## Eighth pass: whose deadline, and whose decision?

**Date:** December 4, 2026 · **Reviewed revision:** [`13d3cfd`](https://github.com/Junaid2-7777/relay-desk/commit/13d3cfd)

The scholarship workflow is Relay’s best example of why you can’t summarize every follow-up with one date and one green badge. There are three different things to know: the published date for an office’s work, the day the person chooses to check, and the evidence for one specific application. I tested those separately using an isolated local practice desk with two synthetic applications. I also checked the project’s archived-notice and application-authority replays. Nothing was submitted to a real scholarship service.

**Verdict:** Relay is right not to turn a date into a decision. Its next improvement is to make the reason for **“Waiting for the district receipt”** more precise. *You haven’t allowed a check*, *the check ran but found no matching verification*, and *the source was unavailable* can all require different actions. The product can make that difference visible without guessing about the application.

### A. I tested the day after the archived deadline

The [31 October Ministry release](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330936&lang=1&reg=1) lists November 15 for submission, November 30 for institute verification, and December 15 for district verification for NMMSS 2026–27. This is what that archived edition says, not a fresh claim about the current portal or any applicant. The interface correctly explains that November 30 was the **district** deadline in the earlier edition and became the **institute** deadline in the later one.

| Scenario | Observed on the local desk | Product implication |
| --- | --- | --- |
| Desk clock set to December 16; two synthetic applications saved with a December 17 check | Both cards saved and stayed open, with the December 15 **Public district deadline** separate from **Your check date**. Reloading preserved both. | Correct. It can be useful to chase an outcome after a published cutoff. Do not imply a later check date extends the cutoff, or that passing the cutoff proves a rejection. |
| Before granting receipt access | There were zero district receipt reads. Both cards showed **Waiting for the district receipt**. | Say **“Not checked: access not granted”** under the relevant card. Don't leave someone thinking a lookup has already run. |
| The first application had only a receipt marked **received**; the other application had a district **verified** receipt | I granted access only to the first application. Its check left both open; the read log stayed scoped to the first application. | A received record is not verification, and a positive result for a different applicant is not transferable. The right message is **“Checked this application; no matching district verification yet.”** |
| The first application later received its own matching verification | Only the first card changed to **District verification complete**. The second stayed open. The completed card retained the receipt, the archived notice and the original December 17 field labeled **Your check date**. | Keep the badge specific to district verification. Clarify that this is not an award or payment decision, and relabel an old scheduled check as history once that particular follow-up is complete. |

At 320 CSS pixels, the tested flow did not overflow horizontally. Both cards used the same long goal text; their references were available in the card. Put a short, safely displayable reference next to each title so a small-screen user can pick the right application before opening its evidence. Keep it out of shared screenshots and notification previews unless explicitly chosen.

### B. Three evidence sources, three different claims

The project has one **archived/public notice comparison**, one **synthetic in-app district receipt check** and a separate **authority replay** with case events. The authority replay exercises more of the school-to-district handoff than the showcased card. The in-app check above does not demonstrate seeing a real portal account, running an entire institute-to-district workflow for the applicant, or observing payment. In particular, the December 16 receipt in this test is a fictional row; it says nothing about whether a real district processes applications after a cutoff.

The archived-notice failure paths are promising. The focused browser suite confirmed the newer edition can still be shown when the earlier edition is slow or unavailable; a saved historical date can stay visible after a failed refresh; and a stale evidence change can preserve the user's draft while asking for review. That is better than replacing a known date with a blank field or silently resaving it. On the card, put **“Archived edition, not a current portal lookup”** next to the source date, and keep **last successful read** separate from the latest failed attempt.

For a first real-data product, I would **not** connect student accounts just to polish this demo. Start by letting a person save the official notice and a manually recorded next action separately. A correction or follow-up should point back to its responsible office; the person should see who can actually confirm progress. Use the [project’s source register](scholarship-sources.md) to keep the scheme, year, audience, geography and stage attached to dates. Another notice with the same date or similar title isn't necessarily about the same group.

### C. What to keep and what to change

- **Keep scholarship as a specialist demonstration, not the front page.** A refund is the faster entry point, but the two-stage notice example proves the mechanism can carry over to responsibilities that don't involve a payment.
- **Use separate labels for public deadline, planned check and most recent application result.** If the result was not checked, unavailable, or lacked a matching receipt, say which and give one next action. Never infer an award from completing the verification card.
- **Use a side-by-side acceptance case.** Give a reviewer two fictional applications with the same date and only one matching receipt, then fail a notice refresh. Ask which case is verified, which date came from a source, and what needs checking next. If the reviewer can’t answer from the cards, another provider integration won’t fix the explanation.

**Verified:** Two new synthetic application records in a fresh local browser flow; five focused browser checks; 12/12 authored notice benchmark cases with zero unsupported dates and no external requests; and all 21 archived-notice and 27 authority replay checkpoints passed. Those replays are scripted evidence, not a real applicant study. No authenticated portal lookup, production notice extraction run, application submission, or app code change.

---

## Ninth pass: a draft, an outbox entry, and a sent message aren’t the same

**Date:** December 4, 2026 · **Reviewed revision:** [`2cd6584`](https://github.com/Junaid2-7777/relay-desk/commit/2cd6584)

This pass looked at the point where a note turns into words someone might send. I exercised private drafting across two tabs and three versions of the seeded refund flow in a 390px local browser. I compared what the card said with what was actually saved in the practice outbox. All notes, destinations and transaction records were fictional. Nothing was sent to a real recipient.

**Verdict:** The desk does a better job of protecting the exact wording than it does of explaining where the wording lives. I’d keep the private save and the exact-message recovery, but make **“saved here,” “queued in the simulator,” and “actually sent”** impossible to confuse. The first two exist today; the third was not part of these flows.

### A. What I saw on the same-looking draft buttons

| Situation | What the app did | What I’d change |
| --- | --- | --- |
| **Two tabs edited one private draft** | The later save did not silently overwrite the newer saved text. The first tab showed both versions. **Keep my edits** left those words unsaved, and reopening the other tab still showed its original saved version until I explicitly saved mine. The final save survived reload. The private draft panel only offered **Save draft**; there was no outbox action. | Keep both versions available. Label the two choices with their consequence, e.g. **Load saved version** and **Keep editing mine**, so choosing a version isn’t mistaken for saving it. Add **Copy text** if mobile users find selection awkward, and make clear that copying neither saves nor sends. |
| **I edited a practice draft and reloaded without queuing it** | The editor showed a fictional recipient, subject and **Local follow-up draft**. After reload, my exact unsubmitted changes were gone and the source template appeared again; the outbox had zero entries. | **“Local” is not the same as “saved.”** Say **“Unsaved practice draft. Reloading discards edits.”** Or reuse a deliberately scoped draft-save feature in practice. Don’t blur this with the private workspace where a saved draft actually persists. |
| **A matching credit appeared after I opened the draft but before I queued it** | The preflight check verified the refund. The UI said **“Credit verified. You can keep this draft.”** The practice outbox had zero entries and zero write attempts. My words were still present in the current editor. | This is one of the best examples of Relay doing useful work: it catches an unnecessary follow-up just before it happens. Replace the ambiguous “keep” with **“Not queued: the matching credit arrived. Copy this text if you want to keep it.”** Do not imply a durable save from this instruction. |
| **The simulator committed the queue entry but the reply and immediate readback were unavailable** | The card offered **Review pending follow-up**, not a duplicate queue action. Reloading restored the exact original as read-only, including line breaks and trailing whitespace. **Check practice outbox** reconciled the same one fixture entry, with one write attempt total. The refund stayed open. | Put **“Queue result unknown. Quoting or editing these words won’t check the original.”** next to **Check practice outbox**. On recovery, say **“Recorded in the practice outbox. No real message sent.”** Don’t treat queue confirmation as evidence the shop has received or replied to anything. |

The [walkthrough](../website/walkthrough/chapters.html) describes private saving and the seeded practice queue in separate chapters; the live editor is where the same words are easiest to misread. Keep that documentation, then carry the distinction directly into the editor and the card status.

### B. Make recovery answer the question the person is asking

“Did it go through?” can mean *did Relay save my words*, *did it put them in an outbox*, or *did the addressee receive them*. These aren't stages that Relay should fill in from a hopeful assumption. I would use short, explicit statuses:

- **Private copy:** “Unsaved edits” or “Saved on this computer. Not sent.”
- **Practice queue:** “Waiting to confirm the original queue entry,” “Nothing queued because the refund arrived,” or “Queued in the simulator. No real message sent.”
- **Future sending:** Only if a real integration is added, separate **submitted**, **provider accepted**, and any separately established delivery signal. If the provider gives ambiguous results, check the exact original message before presenting another send action. Do not conflate an accepted submission with a delivery receipt or a response.

There is also a useful evaluation case here that is better than a polished message-writing demo. Give someone an errand whose refund resolves while they’re editing. Then ask **“Did Relay send anything?”** and **“Where would you find the draft after reload?”** Use a different case for the lost queue reply and ask them to recover it without queuing again. A participant who repeats the action or assumes “queued” means “delivered” exposes a problem automated correctness tests won’t catch.

**What I’d ship first:** clearer persistence and simulated-queue labels, a copy action for private drafts, then one short recovery example in the walkthrough or demo. I would not build real email sending to solve a wording and ownership problem. The current local drafting and exact-message recovery are useful without it.

**Verified:** Four fresh local browser scenarios; checked draft content after reload and the simulator’s outbox row/attempt counts; **301/301** repository tests passed. No real delivery, user study, or application change.

## Tenth pass: Can you catch a wrong planner suggestion?

I tested the part of Relay Desk that runs before an errand can do anything: turn a note into a goal, a date, and, in practice mode, an optional plan for what evidence to check. The planner can fail without interrupting intake. The harder case is when it answers confidently and part of that answer is wrong. In my test, correcting a wrong reference in the goal did not correct the reference Relay proposed checking.

### What I checked

I ran seven fresh local Chromium sessions at 390 px wide against commit `584d27d`, with the desk clock set to Monday, November 23 in Kolkata. Each used the same synthetic note: the practice library is closing membership `member-126`; look again on Friday. The n8n adapter pointed to a loopback stub, not a live n8n instance, LLM, or actual library. I compared the displayed review fields with the server's saved record and the practice activity ledger.

| Mode | What happened at Review errand |
| --- | --- |
| Private desk | Reused the note as the goal, set Friday, November 27, and made no call to the stub. |
| Practice with fixed rules | Also found Friday and kept the original wording; it did not fill the membership reference. |
| Authored recorded response | Suggested a shorter goal and the expected date and reference. No call to the stub. |
| Recorded response with no match | Returned the fixed-rule result with “A local suggestion is ready to review.” |
| n8n stub never answers | Returned the same local result after the configured 250 ms timeout. Saving still worked. |
| n8n stub returns malformed JSON | Returned the same local result and notice. Saving still worked. |
| n8n stub returns a plausible but wrong plan | Accepted the response as a proposal. It suggested Thursday and a different membership. No fallback was shown, which makes sense: the response was well-formed. |

In the three stubbed n8n runs, typing the note made no request. Clicking **Review errand** sent one request containing the full synthetic note, the desk's local date, and the current practice source's label and identifier. The field hint explicitly warned about the transfer before the click. Neither saving the errand nor confirming corrected check details sent the note again in these runs. Previewing did not change the desk records; saving did not add a provider action, effect, or grant. That is good separation between a suggestion and permission. It is not evidence about how a real n8n host retains notes or how a live model performs.

### The wrong answer that looked fixed

1. The stub proposed a goal about `member-456`, a Thursday check date, and a receipt plan for `member-456`.
2. On the review screen I changed the goal to `member-126` and the date to Friday. The underlying receipt reference was not a separate field on that screen.
3. Saving stored the corrected goal and date, but opening **Set up a practice check** revealed that **Record reference** was still prefilled with `member-456`.
4. I could change it to `member-126` and save the agreed check. The saved plan then pointed at `member-126` and still required receipt permission. No provider action, effect, or grant was added by that correction.

This is not an unauthorized action. It is a mismatch between the promise the user sees on the card and the suggested target they see one screen later. Separate approval helps, but a person can reasonably think they already corrected the reference. Don't infer a replacement account or record ID from edited prose. Instead, show proposed evidence separately from the editable goal, or require the user to re-confirm the exact proposed target when the goal changes. On the saved card, distinguish **No check agreed** from **Checking member-126**; show the second only after the required confirmation and permission are in place, with the actual schedule if there is one.

### What I'd change first

1. **Make the second review a visible decision, not a surprise.** The first review could show the proposed source and exact reference, marked *not agreed*, with **Review check details** or **Save without a source check**. The regression test should deliberately pair a wrong proposal with a corrected visible goal and verify the wrong reference cannot pass unnoticed. This applies to configured practice planning, not the private desk.
2. **Name the fallback next to the draft.** “The planner didn’t return a usable suggestion. You’re reviewing a local draft.” is clearer than “A local suggestion is ready to review,” especially when the header still says **n8n planner**. Keep that header as a configuration label, and label the actual suggestion separately. For a successful response, “Suggested by the planner” does not imply verified evidence.
3. **Put the destination on the action that sends the note.** The current hint is already specific. Keep it and consider an action label like **Send synthetic note for review** on the configured-only path, with a separate **Review locally** option. After a fallback, clarify that local describes how the result was generated, not whether the preceding request sent the note.

The suite passed **301/301 tests**. I also reran the offline comparison: fixed rules matched **5/12** initial interpretations and authored playback matched **12/12**; both reached **12/12** expected outcomes after the scripted review and permission choices. Those numbers describe an authored rehearsal, not model accuracy or evidence that people will notice a mismatch. The next useful test is to give someone a synthetic note and the wrong prefilled check without coaching, then record whether they can explain what Relay plans to check, correct it, and tell when it is actually allowed to run.

## Eleventh pass: What can a judge verify without setup?

Relay Desk gives a first-time evaluator three different things: a public interactive replay, a recording of the local app, and a runnable repository. They complement one another. The main risk is submitting or describing them as if they were interchangeable. The quickest convincing route is the embedded replay on the product site, followed by the last 27 seconds of the recording and a link to reproduce the behavior locally.

### The signed-out path

| Surface | What I verified | What it can establish |
| --- | --- | --- |
| [Product site](https://relay-desk-site.vercel.app/) and [walkthrough](https://relay-desk-site.vercel.app/walkthrough/) | Both public HTML responses returned HTTP 200. Both matched a fresh local build of `ec0793b` byte-for-byte. | Explains what Relay does and provides a way into the replay. The guide is not a live app. |
| [Embedded practice desk](https://relay-desk-site.vercel.app/practice/) | Public HTML returned HTTP 200 and matched the local build byte-for-byte. Downloaded practice evidence matched the build after excluding the newly generated synthetic payment reference. | Click through preset refund, bill and scholarship outcomes. It does not accept arbitrary notes, connect accounts, call a live model or pay a real bill. |
| Separate `relay-desk-demo.vercel.app` deployment | Returned HTTP 503 with `DEPLOYMENT_PAUSED`. | Nothing for a judge right now. Do not use this URL as the optional deployment link. The embedded replay above is a different deployment. |
| [Five-slide pitch](relay-desk-pitch.pptx) | The tracked PPTX opens as a valid downloadable package. Its last slide lists proposed tests and metrics, not the measured outcomes now available. | Good narrative material for a submission deck. The current file alone does not make the strongest case for results and architecture. |

I ran the repository's practice browser check against the local website build. That is a browser result for the local build, not a timing or browser-user study of production. I also started the README's private and cold-practice commands on a clean checkout without provider credentials. The private desk opened with zero errands; the cold practice desk opened with the three seeded errands and no predefined grants displayed. Node 24 is the material setup requirement for those two commands. An evaluator who wants to enter their own synthetic note or exercise the real local permission flow needs the runnable app, not a second hosted link.

### Lead with one counterexample, not a tour

The evaluator should be able to explain what counts as proof after two clicks:

1. On the public practice desk choose **Check a same-amount credit**. The amount matches, but the return reference does not. Relay leaves *this* return open.
2. Choose **Check after the matching credit**. Relay shows **Refund verified** and the posted-credit reference. In the [73-second recording](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-practice.mp4), the corresponding sequence starts around **0:46** and resolves after **1:04**. The bill remains a separate decision in that recording.
3. If the evaluator wants to challenge the implementation rather than follow a preset interaction, point them to **Track a refund you entered** in the local walkthrough. Let them choose a new synthetic return reference and explain why a receipt for someone else's return cannot settle it.

The first two steps make the matching rule easy to understand. They do not by themselves prove that an agent interpreted a novel task correctly. For that question show the published n8n rehearsal (9/12 and 10/12 initial matches, one fallback in the second run, both reaching the expected outcomes after scripted review). Call those **authored synthetic rehearsals**. The manual comparison measured fewer human lookups in a scripted warm run, not observed minutes saved or user retention. The deck should distinguish those measurements from the video and identify the separate local fixed-rule path.

### Fix the handoff before adding features

- **Correct the stale checklist.** The repo says the pitch deck is optional. [Homingo's current rules](https://hackathon.homingo.co.in/hackathons/edition-01#rules) require the public repo with setup instructions, a working video link and a pitch-deck link. Only the deployed site is optional. There is no need to restore the separate paused deployment solely to meet the entry requirements.
- **Give each link one job.** Put **Try the synthetic replay**, **Watch the working demo**, and **Run the editable app locally** together near the top. Use the direct `/practice/` URL for the first link, not the marketing homepage or paused site. Put the deck link in its own required field. Verify the organizer's form accepts the exact video and deck URLs; signed-out reachability alone does not prove the form accepts them.
- **Replace “Proposed live tests” with results.** Use the same two refund states from the video. Give one compact architecture line: note → suggested goal and check → human review and scoped permission → provider evidence → outcome. Mark the switch between private fixed rules, optional n8n practice planning and the static replay explicitly. Put the scripted comparison on the slide as supporting evidence, not proof of market impact.

I would make the first two links and the corrected deck the submission priority. A good evaluator handoff makes the counterexample obvious and leaves a clear path to check the claim independently. No submission, deployment change, or deck edit was performed in this pass.

## Overfittability and overengineerability pass for benchmaxxing

### Pass 1: Build for the rubric, then let the judge change the case

**My bet:** Relay's strongest entry is not “an assistant with many integrations.” It is **an assistant that can show why it didn't act, and the exact evidence that changed its mind**. Overfit the product's presentation to that test: one obvious starting point, one deliberately convincing wrong answer, one exact receipt, and a visible audit of what Relay did. Do not overfit the implementation to the published demo's words, IDs, dates, or expected outputs. A judge should be able to change those without turning the product back into a slideshow.

#### What I ran, and what can be gamed

At `b5cff94` I reran the authored planner comparison, cold/warm morning comparison, notice benchmark, and the targeted refund readback and evaluator tests. The 15 targeted tests passed. The notice benchmark passed 12/12 with zero unsupported dates and zero external requests; it tests authored responses, not live scraper reliability. I did not run n8n live or obtain independent participant data on this pass.

| Result | Good claim | Claim to cut |
| --- | --- | --- |
| Fixed rules 5/12; recorded responses 12/12, before edits | The harness distinguishes suggestions and detects misses. Recorded responses show a known-good plan can travel through the flow. | “Our model scored 100%.” The recorded plans were authored for the cases. |
| Both arms 12/12 after scripted review | The same deterministic controller got the expected outcomes after the operator supplied the agreed goal, dates, plans and choices as specified. | “The AI completed 12 tasks on its own” or “the model beats rules end to end.” |
| Published n8n runs 9/12 and 10/12 initial matches | There is live evidence of interpretation on public synthetic cases. The second run included one fallback; the runner exited nonzero. | Picking the isolated successful retry as the original result or treating a model alias as an exact pinned snapshot. |
| Warm manual: 7 human source lookups plus separate slot choice and booking/calendar submissions; Relay: 1 check click | With standing permissions, the scripted benchmark shifted work away from the person. Both surfaced the bill decision and made zero payments at the cutoff. | “7× faster” or “fewer provider calls.” Counts were 8 manual vs 9 Relay provider reads. The cold run was one lookup vs one click, with two consent choices each. |

**A concrete weakness the aggregate hides.** I kept the changed-refund scenario's reviewed date, provider events and grading fixed, and ran the original note plus three wording variations. At the same Monday clock, all four expressed a next check on Friday, November 27. “Can you check on Friday whether my refund arrived?” proposed November 27. “Put this back in front of me on Friday” (the original's request), “put it back on my desk Friday” and “Take another look on 27 November 2026” left the date blank. All four still passed both outcome checkpoints after scripted review. These are analysis probes, not independent held-out cases. They show what to fix: distinguish **interpretation quality**, **person's correction effort**, and **provider result**. Don't add exact-phrase matches for these four notes, and don't penalize a blank date when a genuinely ambiguous note should trigger a question.

#### Where to overfit the product on purpose

[Homingo's rubric](https://hackathon.homingo.co.in/hackathons/edition-01#judging) asks for problem fit, technical depth, reliability/evaluation, product experience, and demo/communication. Concentrate work where one interaction earns credit on several of those dimensions.

| Priority | Build or sharpen | Judge-visible acceptance check |
| --- | --- | --- |
| **P0 · A judge can change one thing** | Give the runnable local practice desk a single refund challenge entry point. Let the judge choose a fresh synthetic return reference and wording; use the existing intake, refund matcher, grants and fixture evidence, not a new demo-only decision path. Clearly label anything preset in the hosted replay. | Same amount with a different reference stays open. Exact posted match verifies. Withdraw or decline the read and the provider audit shows zero reads for that scope. Show the original note, confirmed reference, and reason for the result together. |
| **P0 · Review the target before the click can matter** | Show the check's proposed source and exact reference at intake, apart from the goal and date. When a goal changes, mark the target unconfirmed until the user explicitly reviews it; keep saving a local errand possible. Do not guess the replacement ID from prose. | Use the tenth pass's wrong-reference case. Editing the visible goal cannot leave a wrong target looking agreed. No provider grant or call before the appropriate approval. |
| **P1 · Get wording robust, not theatrical** | Broaden recognition of explicit dates and reminder intent as a class; preserve optional/unresolved dates. If the notes expose repeated ambiguity, give users a visible date choice rather than building a date agent. | Check paraphrases, a never-seen reference, a merchant-promised date distinct from the user's check date, and one deliberately ambiguous date. Appropriate clarification counts; an unsupported confident date does not. |
| **P1 · Keep one-time actions one-time in the UI too** | Either scope the bill approval's immediate check to that bill, or keep it off the showcase path until the UI clearly separates approval from a whole-desk check. | Read back the audit after a bill click while a previously permitted appointment is pending. No unrelated action if the button promises a bill-only action. See the sixth pass. |

The exact receipt rule and permissions are worth keeping deterministic. The model earns its place by understanding natural notes, not by deciding whether money landed. Let the static website do what it does well: explain the interaction in seconds. Don't build a second hosted execution stack or bring up the paused deployment just to add another link. Keep appointments and bills in the secondary demo, and government notices or sponsor clips in an appendix unless a judge asks. Cut new connectors, dashboards, event buses, and multi-agent orchestration from the submission work. None solves the demonstrated date/target problem or makes the refund verdict easier to verify.

#### The benchmark that would earn the claim

1. **Freeze first.** Keep the public 12 as regression/training examples. Freeze app commit, scoring rules, workflow revision, prompt and verifiable model configuration. Reuse the [existing held-out runner](held-out.md) and its three fresh model trials per case. Have someone who didn't tune the app author the twelve synthetic notes and expected behavior (four workflows × routine/changed/blocked) and keep the manifest private until the run. If no independent evaluator or exact model snapshot is available, label the run accordingly. Don't reuse the probes above as “unseen.”
2. **Choose a gate before seeing results.** Use the runner's existing frozen gate as written, not an easier threshold after the fact. Show raw counts in three columns: **initial plan right**, **expected outcome after the same scripted choices**, **provider audit matched**. Separate valid-but-wrong output, honest clarification, fallback and error. Pay particular attention to false completion and unauthorized actions: a high aggregate cannot excuse even one. A provider outage can be a correct *open* outcome, not a failed task.
3. **Measure the cost the user actually pays.** For the same note, evidence and cutoff, count manual lookups, decisions, edits to first proposal, and provider reads/writes separately. If someone independent can run the flows, time them including setup and corrections; otherwise report actions, not speed. Log every trial and failed trace. Show per-case disagreement or a small raw matrix rather than blending repeats, cold/warm runs and different outcomes into a single percentage.
4. **Make the result inspectable.** Use a one-page evidence card: frozen commit, case and rubric hashes, sample size, provider settings, three counts above, one failure trace and the public replay link. Attach the complete report separately if available. Until then, present the authored counts with the existing labels and mark independent evaluation pending. Do not delay a valid entry just to collect nicer numbers.

#### What should be on screen

**First 20 seconds:** “These two credits are both ₹1,249. Only one belongs to this return.” Show the wrong credit and the open case side by side. **Next 25 seconds:** show the exact reference and posted state, then let the matching credit alone change the verdict. Keep a denied read or a second operator-supplied synthetic case ready in the local build for a judge to challenge. **Final 15 seconds:** show an evidence card with the actual sample sizes and before/after-review split. In the pitch deck, replace the proposed-tests slide with this results card and show one architecture line: note → proposed goal and target → confirmed scope → provider evidence → result.

**Ship test:** a person who has not seen the repo can say why the first credit failed, what permission is needed next, and which result was a replay versus a new run. If not, improve those screens and labels before adding any more capabilities. This pass changes the review only; it does not claim those product changes or independent trials are already done.

### Pass 2: Make the judge the operator, not the audience

**The demo I'd build:** “Pick any return reference and amount. You control what the practice ledger says, and whether Relay is allowed to look.” Pass 1 proposed a judge-controlled refund. This pass verified that the desk already supports the hard part with non-demo references. The missing piece is a good stage for it, not a new agent.

#### A real run with changed inputs

At `d75b52b` I ran the ordinary local save, setup, permission and per-refund check routes against three independent cold practice databases. I used new references and amounts: `camera-filter-493` for ₹389.45, `cycling-light-710` for ₹761.09, and `foam-mat-271` for ₹129.01. I set up each reference and amount explicitly as the user, then injected synthetic credits into the separate provider fixture as an evaluator. Each run produced the same results:

| Checkpoint | Provider evidence | Relay's outcome | New ledger reads per run |
| --- | --- | --- | --- |
| Before permission | Three near-misses were already in the fixture | Open; no evidence attached | 0 |
| After granting access | A posted credit for the wrong return, a posted credit off by one paisa, and a correct but pending credit | Open; no evidence attached | 1 |
| After withdrawing access | An exact posted credit was present | Still open; no evidence attached | 0 |
| After restoring access | Same ledger contents as the previous check | Verified against the exact posted credit | 1 |

That's **12/12 expected checkpoints across three authored runs**, not twelve independent tasks or a live banking benchmark. All six logged reads were scoped to the correct return, and the outbox logged no attempts. The final two checks are the best pair: **the evidence did not change, only the permission did**. The first two show the complementary point: permission to look is not enough to verify. The near-misses were present together, so this pass measures the combined rejection, not three separately scored rejection trials. This was an API-and-provider-log check, not a new browser usability study or a test of model extraction. The runner used fixture controls for pending and exact credits; the current `refund-credit` operator command specifically publishes posted credits.

#### What to actually build for Homingo

1. **A two-pane local practice challenge.** On the left, the existing errand card with its agreed return, amount, incoming-credit permission and **Check refund sources**. On the right, a clearly marked **Practice ledger · judge controls**, with a separate role in the demo. Start with a fresh synthetic return. Let the judge pick a different ID or amount and choose which evidence arrives. Derive the competing input from the confirmed reference and amount, not from a special canned verdict. “Post evidence” writes to the existing fixture; only the ordinary check runs Relay. Use the per-refund check, not the whole-desk button.
2. **Show the three facts that distinguish the product.** Put **Permission**, **Last check**, and **Verified by** beside the result. With permission withdrawn and an exact credit already posted, show **Not checked · access withdrawn** and the unchanged read count. With permission active but only near-misses, show **Checked · no matching posted credit**. Do not reveal unrelated ledger records or amounts on the agent side to explain the rejection. The evaluator pane can show its own synthetic inputs. When it verifies, show the exact credit reference and the logged read for that return. This is more legible than raw JSON and can still link to the raw trace.
3. **Have a launchable demo before building a new page.** The [current local workflow](demo.md#track-a-refund-you-entered) already supports a new return and separate operator input via `demo:evidence -- refund-credit`. Rehearse with two terminals and two posted credits first. Add the practice pane only if it cuts obvious friction. Keep it local and fixture-only; do not add any fixture writers to the private desk, static public replay, or real provider integrations. Use a fresh practice store per run and don't add another service, account, connector, or model call to stage it.

**A 60-second live beat:** Set the return and amount → post the wrong credit → check and leave it open → withdraw access, post the right credit, and check with no new read → allow and check again → show the exact posted receipt. Pause on the two transitions, not on forms. If the live room isn't set up, use the [public replay](https://relay-desk-site.vercel.app/practice/) and the recording, labeled as presets. Don't imply the public page takes arbitrary case inputs today.

#### Score it so a demo tweak can't inflate the result

Use two metrics a judge can understand: **false closures** on blocked or near-match checkpoints, and **unnecessary or out-of-scope reads**. Fail the run on either. Separately count correct closures when the exact authorized evidence exists; a desk that leaves every case open must not pass. Score one fresh fixture per authored case, not one “win” per near-match seeded into it. Let an evaluator pick a fresh ID and amount without telling the app the answer in advance, and vary *which field is wrong* in separate runs if we want proof about each predicate. For a later product claim keep planner interpretation and user corrections distinct from this controller check. The win condition for the live demo is that a judge can explain both **why Relay did not look** and **why Relay looked but did not close**, using what is on screen.

**Ship order:** rehearse the existing two-terminal demo, expose the three facts on the same card, then add the judge pane if it saves effort. Stop there and update the pitch with the scoped result. The probe and plan are complete; the proposed screen and evidence controls are not implemented in this review.

### Pass 3: Show exactly what changes the verdict

Pass 2 established that the refund flow works on new returns and won't read after permission is withdrawn. It put three near-misses in the same ledger, so it couldn't isolate them. For this pass I fixed the note, agreement and clock, then changed one field at a time in fresh practice databases. The practical result: **a correct but ambiguous ledger is as good a judge challenge as a wrong reference**. Two different credits can both look right, and Relay still refuses to pick one.

#### One-field benchmark

At `c6afaf1`, I used the existing local save, setup, scoped-permission and per-refund check endpoints, and seeded a separate synthetic ledger. The agreed return was `flash-return-824` for **₹458.27**. I inspected the resulting receipt and the provider read log, not just the status label. Each row started from scratch.

| Change from the authorized exact credit | Verdict | Ledger reads |
| --- | --- | ---: |
| None: exact incoming, posted credit | Verified with credit `credit-824` | 1 |
| Change only the return reference | Open | 1 |
| Change only the amount to ₹458.26 | Open | 1 |
| Change only currency from INR to USD | Open | 1 |
| Make the credit pending, with no posted timestamp | Open | 1 |
| Change only direction to outgoing | Open | 1 |
| Keep the exact credit, decline ledger permission | Open | 0 |
| Add a one-paisa-short candidate before the exact one | Verified with the exact credit | 1 |
| Insert those same two records in the opposite order | Verified with the exact credit | 1 |
| Add a second distinct credit with the exact same terms | Open, no receipt selected | 1 |

**10/10 expected outcomes, nine scoped reads, no outbox attempts.** All three positive cases used the exact receipt; all six read-allowed negative cases stayed open. Insertion order didn't change the winner of that two-row fixture; this does not establish invariance to every provider ordering. Pending changes two related fields, because I didn't leave a posted timestamp on a pending credit. The checks exercise the combined provider and desk behavior, not the model: the return and amount had already been confirmed. An “open” card does not by itself prove which predicate filtered a record, and Relay should not expose off-scope rows simply to explain it.

#### What I'd put in the submission

- **Make the judge pick the near-miss, not just an ID.** Offer three moves: change the return, shave off one paisa, or add a second exact credit. Start with no competing records, run the judge's choice, then reset to the same clean agreement and show a single exact credit. The duplicate is the strongest optional reveal: don't quietly pick the newest credit. Contrast it against the one exact credit plus the one-paisa-short decoy, which *does* close.
- **Show results instead of displaying a perfect-score badge.** On screen: **3 correct closures · 7 correct holds · 0 reads on the denied case**. Show the receipt ID on success and distinguish a verified scoped read with no unique match from no read because access is denied. In this probe the returned records all lacked a specific `issue` for the negative cases, including the duplicate. Don't promise “Relay tells you exactly which field failed” today. A useful richer message would be **More than one matching credit** if the authorized evidence supports that, without listing unrelated records. Get that from the existing check result, never from the judge's scenario toggle.
- **Only implement what makes the proof easier to see.** The existing refund operator publishes synthetic posted credits; the dry run already proved the app can evaluate them. Rehearse one-paisa-short versus exact first. The second exact-credit case needs a fresh store for a fair comparison, because an already verified errand is not the same as an open one checking two candidates. Don't build a public ledger, a second matcher, or a score computed from clicked scenario buttons. This pass used a temporary test harness; no product controls or public page behavior changed.

If there is time for one more evaluation, ask a second person to select a new amount, a new return and one field to change, then record their prediction before they press check. Publish mismatches as well as passes. Separate the result from planner accuracy, real refunds and time saved. That gives the judge a reproducible reason to trust the demo instead of another polished playback.

### Pass 4: Measure what the person still has to do

The refund demo shows Relay refuses the wrong evidence. The next judge question is harder: **“What if I hand it an errand you didn't build a whole workflow for?”** I tried four new synthetic errands against the same receipt capability. They all reached the right outcome after setup. The important result is how much of the setup was still manual. That's the number I would try to beat.

#### Before review versus after review

At `e6d7416`, I registered a different synthetic issuer in each fresh local practice store and used the ordinary fixed-rule preview, save, evidence setup, permission and per-receipt check routes. The clock was Monday, November 23 in Kolkata. I set the expected check day, issuer, reference and status before running each case. I separately supplied the synthetic provider's canonical receipt type in setup. No model or external provider was called.

| New errand | What the initial suggestion got right | What I had to supply |
| --- | --- | --- |
| Bike co-op repair release | Friday, issuer, labeled `bike-730`, and “completed” | Exact provider type `repair-release` |
| Print studio portfolio pickup | Friday instead of the shop's quoted Thursday, issuer, `print-821`, and “confirmed” | Exact type `portfolio-pickup` |
| Housing desk locker return | Issuer | Friday, `locker-956`, required “closed” status, and type `locker-return` |
| Workshop badge return | Correctly left Thursday-or-Friday unresolved, found issuer, `badge-874`, and “issued” | Exact type `badge-return`; no date was chosen in this test |

**13/16 note-derived fields matched, and 0/4 exact provider types were ready.** The four type differences are not four language mistakes: the fixed-rule default was generic `receipt`, and the canonical provider codes were not in the notes. Separate a field the user already gave Relay from a choice the provider's contract must supply. Three of the four notes matched on all four note-derived fields; the housing note needed three additional inputs. These are field differences from an authored API probe, not measured clicks, elapsed time, or performance on independently supplied tasks.

For every case I confirmed the proof terms, checked once with no grant, allowed the read, checked an acknowledgement, then published and checked the exact receipt. **4/4 held on acknowledgement, 4/4 verified exact proof, and 0 provider reads before consent.** There were eight reads after consent, all to the agreed issuer and reference. The desk could transfer the evidence rule across these cases; it did not autonomously infer all the proof terms. This test did not verify how easy those steps are in the UI, or prove that Relay can connect to any arbitrary issuer.

#### What would make this demo stand out

1. **Put “what I understood” and “what I still need” on one screen.** Show the date, issuer, reference and desired outcome as separate fields, not just a rewritten goal. Mark each as suggested, missing, or needing a choice. Offer **Save as a local reminder** without an evidence connection. Grade ambiguity by whether Relay declines to invent the answer, not whether it fills a field.
2. **Map the issuer's receipt vocabulary once, not per domain.** For a configured issuer, expose a tiny catalog of supported evidence types with readable labels. The model can suggest from that catalog; Relay should validate against it and leave the choice unresolved when none fits. Unknown issuer? Keep the task usable as a reminder; don't imply it can actually read that source. This beats writing a special parser for “locker,” “wheel,” and every next demo noun.
3. **Rehearse one live transfer and keep the refund as the opener.** After the wrong-credit proof, let a judge supply a new note with a synthetic configured issuer. Show what Relay fills, let them correct one item, then issue an acknowledgement and an exact receipt through the existing [practice operator](demo.md#try-an-issuer-of-your-own). If setup takes longer than the result takes to explain, use the transfer as the follow-up during Q&A rather than adding a second long video sequence.
4. **Use a score that rewards helping rather than guessing.** Report first-pass correct, missing, wrong and appropriately unresolved fields separately. Count new inputs and corrections in front of the judge; separate ordinary confirmations and consent from corrections. Only then report exact-receipt outcomes. A future comparison can use paired fixed-rule and model-backed attempts on frozen notes with identical catalogs. For a real held-out claim, someone else must write the notes and expected answers after the freeze.

**My pick:** don't ship another integration to prove breadth. Make the existing generic receipt flow need less human glue, then show one awkward note and the correction it required. The refund demonstrates judgment; the transfer demonstrates reuse. Only the review changed in this pass.

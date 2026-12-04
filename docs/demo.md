# One refund, then a busier morning

## Build the practice replay

The static practice demo covers three cases. Check a refund against a wrong credit and a matching one. For the revised bill, choose whether to leave it unpaid or approve the exact amount once and read the resulting settlement. Compare both archived scholarship notices, then follow a synthetic application until the district receipt arrives. Relay builds this replay from evidence checked by the local practice server. [Build and browser verification](../hosted/README.md)

## Recorded walkthrough

The 73-second silent recording includes on-screen captions and uses separate local directories for the private desk and the synthetic fixed-rule practice household. The pinned player opens directly in signed-out Chromium and supports seeking to the final refund receipt. [Play the practice recording](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-practice.mp4) · [Repository copy](media/relay-desk-practice.mp4)

- **0:00–0:26.** Enter the refund note, review the Friday 27 November check and save. Reopen the desk and find the original note and open errand. The inspection trace shows zero account permissions and provider reads.
- **0:26–0:46.** Check the returning household. The revised ₹1,180 bill needs a decision under the ₹900 standing limit. Provider and calendar records agree on the free 3 pm visit. The original 11 am calendar commitment stays in place.
- **0:46–1:04.** By **0:52** a same-value credit for another return leaves this refund open. The fixture operator then posts the ₹1,249 credit for `return-demo-1249`.
- **1:04–1:13.** The card shows **Refund verified** at **1:04**. At **1:07**, **Refund evidence and access** shows **Posted credit demo-posted-refund**. The bill still awaits a decision.

### A fresh refund under changing permissions

This 30-second Chromium recording follows one new ₹458.27 return, `lamp-kit-742`, in a fresh local practice household. The captions report the number of new ledger reads from the synthetic provider’s log after each click. The operator supplied the credits and the browser followed scripted choices. [Play the captioned refund challenge](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@main/docs/media/relay-desk-refund-challenge.mp4) · [Repository copy](media/relay-desk-refund-challenge.mp4) · [Recorded revision and runner](https://github.com/Junaid2-7777/relay-desk/blob/421d751982abefc34b90a67e43474d050c368fbf/scripts/refund-challenge.mjs)

| Seek to | What the recording shows | New ledger reads |
| --- | --- | ---: |
| 0:00 | The saved errand shows its agreed return, amount and missing permission. | — |
| 0:06 | **Check refund sources** leaves the case open before consent. | 0 |
| 0:12 | The shopper allows access. A posted credit of the right amount belongs to another return. The case stays open. | 1 |
| 0:19 | With access withdrawn, the exact credit is already present. The check pauses and the last successful read stays at 9:02 am IST. | 0 |
| 0:26 | Restoring access lets the desk read the same ledger and verify **practice-refund-exact-credit**. The outbox had zero attempts across the run. | 1 |

Reproduce the four checkpoints with `npm run challenge:refund -- lamp-kit-742 45827`. The second argument is an amount in paise. A fresh reference and amount exercise the same browser flow. [Local setup and controls](#track-a-refund-you-entered)

## Compare the public deadline

The 33-second sponsor clip opens with an earlier live Olostep check, then uses an explicitly labeled archived replay of the current desk to demonstrate both stages and the complete synthetic application. Separate live checks recovered all four stage dates. [Play the sponsor clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) · [Repository copy](media/relay-desk-olostep-evidence.mp4) · [Live observations](olostep.md#live-observations)

- **0:00–0:07.** An earlier live Olostep read shows both Ministry releases and the district date change.
- **0:07–0:14.** Current archived replay shows that 30 November was the district date in the first notice and the institute date in the next. Four passages support the comparison.
- **0:14–0:26.** Save a synthetic application with an 11 December check. A scoped district lookup leaves it open when the evidence comes from the wrong issuer or application.
- **0:26–0:33.** The matching practice receipt, **district-204**, verifies the same errand.

[Play the complete earlier live district walkthrough](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@b9e84126861486b6b87ef3bd636b519b52c3c4be/docs/media/relay-desk-olostep.mp4)

1. Start `npm run demo:sources -- --reset --cold` for the live Olostep read, or `npm run reset -- --cold` to replay both editions offline. Open **Source checks** and choose **Compare notices**. Institute verification moved from **15 November to 30 November**. District verification moved from **30 November to 15 December 2026**. Open the publisher links or read each stage's passage on screen. [Olostep configuration and live evidence](olostep.md)
2. Enter the synthetic reference `nmmss-204` and choose **12 December** for **Your next check**. Save the scholarship follow-up. In the new errand, open **Ministry notice on your follow-up**. The official deadline and chosen date appear separately. Refresh the desk and find the same open case. No receipt access has been granted.
3. On that errand, open **Permissions** and allow the issuer receipt. In a second terminal, use the same practice data directory and operator clock as the desk. Publish a school claim about district verification and a district receipt for a different application. Select **Check district receipt** on that errand and confirm this application stays open.

   ```console
   npm run demo:evidence -- receipt-source school-practice "Practice school"
   npm run demo:evidence -- receipt-record school-practice nmmss-204 district-verification verified school-204
   npm run demo:evidence -- receipt-record district-practice nmmss-999 district-verification verified district-999
   ```

4. Publish the correlated district receipt and select **Check district receipt** again. The same errand shows **District verification complete** and **district-204**. The district record verifies this stage of the synthetic case. The source panel still shows the public deadline.

   ```console
   npm run demo:evidence -- receipt-record district-practice nmmss-204 district-verification verified district-204
   ```

Choose **Check equipment connection** to see the most recent event for the practice equipment twin. The labeled replay shows a disconnect. Point out separately what the broadband provider confirmed and what the calendar recorded. A fresh connection event can help someone prepare for the visit. [Cyberwave configuration and replay](cyberwave.md)

## Live walkthrough plan

**Demonstration plan · 2 minutes 20 seconds.** Open with one person typing one errand into an empty desk. Then switch to the practice household and show what the desk can do with scoped permission. Keep the simulated clock and planner mode visible in the recording. Every message, account, amount and appointment in the practice household is synthetic. [Run the local build](build.md#run-the-local-build)

Start with “The shop said it would refund me. Can you help me check on Friday?” The person can type that sentence or paste the relevant line of an edited sample message. Save the open errand and its next check. Pause on what the desk can honestly say at this point. The person has a promise and a day to check. Relay has never read their account.

## Prepare the fixture

- Prepare a first-use state with one synthetic shop message, zero connected sources and no standing permissions. Saving the errand should produce zero provider reads, messages or payments. The first screen should give the person a useful next step even if they decline every connection.
- In a separate, returning-user state, seed the Monday 23 November 2026 IST session with one ₹1,249 return and a merchant promise. This person has allowed the desk to check the specific account for that return. Initially its ledger has no matching posted credit.
- Give the desk permission to book one free broadband visit on Tuesday afternoon, 24 November. The provider offers 11 am and 3 pm. An existing household commitment occupies 11 am. The household controls that event.
- Seed the electricity account with its ₹900 limit. Deliver the ₹850 invoice and its replacement for ₹1,180 **before the first payment decision**. Both versions refer to the same unpaid bill.
- Start with no booking, no managed service-visit calendar entry and no bill payment. Give the judge separate controls over the provider records. The agent can inspect those records and exercise its own scoped tools. Only the responsible provider can issue a settlement, booking confirmation or account-closure record. [Proposed architecture](architecture.md)

Run `npm run demo:evidence -- unrelated-credit` and `npm run demo:evidence -- matching-credit` from a second terminal while the practice desk is open. Choose **Check your errands** after each event and compare the brief with `/api/fixture/refund`. After a practice payment is accepted, `npm run demo:evidence -- settle-bill` publishes the biller's matching settlement. For the library example, save “Track my membership with Practice library reference member-17 until it is closed”, confirm the receipt plan for `member-17`, and allow its read. Publish `membership-acknowledged` and then `membership-closed` through the same command and check after each. These commands write synthetic records directly to the fixture stores. They target `.relay/demo` by default. For another practice directory, set `RELAY_DATA_DIR` in the operator terminal. Match the running desk's `RELAY_CLOCK` if it overrides the fixture date.

## Rehearse an ambiguous refund and source outages

Use a fresh practice household with both **Shop thread** and **Incoming credits** allowed. Use **Check refund sources** in **Refund evidence and access** after each step. The operator commands change the synthetic sources. The desk reads them when the person checks.

1. Run `npm run demo:evidence -- refund-unlinked-credit credit-a` and check. Repeat with `credit-b` and check again. Both credits have the right amount and lack a return reference. The refund stays open.
2. Run `npm run demo:evidence -- refund-link-credit credit-a unrelated` and check. An unrelated practice shop supplies the cross-reference and the refund stays open.
3. Run `npm run demo:evidence -- refund-offline merchant`, then `npm run demo:evidence -- refund-link-credit credit-a merchant`. Check again. The correct link is present in `/api/fixture/refund`. The shop read fails and the refund stays open. Inspect the two failed attempts and the unchanged last successful shop check.
4. Run `npm run demo:evidence -- refund-online merchant`, then `npm run demo:evidence -- refund-offline credits`. Check again. The ledger read fails and the refund stays open even though the shop can identify `credit-a`.
5. Run `npm run demo:evidence -- refund-online credits` and check again. The brief verifies `demo-unlinked-refund-credit-a`. Compare the exact posted credit, the shop's link, and the ledger read restricted to that linked credit ID in `/api/fixture/refund`.

`refund-link-credit` records the operator’s `RELAY_CLOCK` as `issuedAt` and keeps the first issue time on repeat runs. An earlier desk check cannot use that link to look up a credit. A later contradictory link makes the association ambiguous for subsequent checks. Links saved by older builds have `issuedAt: null` and retain their earlier behavior because their original publication time is unknown.

## Try an issuer of your own

Use a running practice desk and a second terminal pointed at its practice directory. The operator can choose any synthetic issuer, subject, record type and required status. This rehearsal uses a community centre and a returned key.

1. Register the source with `npm run demo:evidence -- receipt-source practice-centre "Practice community centre"`. Publish its offered proof with `npm run demo:evidence -- receipt-proof-type practice-centre key-return received`, then reload the practice desk.
2. Save “I returned the key to the community centre. Can you check on Friday?” In **Set up a practice check**, choose **Watch for a receipt** and enter `practice-centre` and `key-17`. Under **Proof offered by this issuer**, choose **key-return · received**. Review the record type and status, save the plan and allow the issuer receipt read in **Permissions**.
3. Run `npm run demo:evidence -- receipt-record practice-centre key-17 acknowledgement pending ack-1`. Select **Check your errands**. The acknowledgement appears as issuer activity and the errand stays open.
4. Run `npm run demo:evidence -- receipt-offline practice-centre`, then publish the matching record with `npm run demo:evidence -- receipt-record practice-centre key-17 key-return received proof-1`. Check the desk again. It shows the issuer outage and preserves the previous successful check. The fixture's native read log at `/api/fixture/receipt` shows the two failed attempts.
5. Run `npm run demo:evidence -- receipt-online practice-centre` and check again. The card shows the matching receipt `proof-1`. Compare its issuer and reference with the native record. The receipt timestamp comes from the operator’s `RELAY_CLOCK`.

The list uses proof types the operator registered for that issuer. Opening or choosing a proof performs zero receipt reads. You can also type a custom **Record type** and **Required status**. If the issuer has no configured source, saving keeps the errand open for a manual follow-up.

## Track a refund you entered

1. Start `npm run reset -- --cold` in a fresh practice directory. Enter **“I returned a kettle. Check whether my refund arrives on Friday.”** Review and save the errand.
2. In **Set up a practice check**, choose **Track a practice refund**. Confirm reference `kettle-return-82` and expected credit **₹474.25**. In **Refund evidence and access**, allow **Incoming credits**. The shop thread remains private unless you allow that separate scope.
3. In a second terminal, point the fixture operator at the same practice directory. Publish the same amount for another return by running `npm run demo:evidence -- refund-credit wrong-kettle other-return 47425`. Check the new errand. It stays open and reads only its agreed return.
4. Reopen the same practice desk with `npm run demo`. Publish `npm run demo:evidence -- refund-credit matched-kettle kettle-return-82 47425` and check again. The original errand verifies against **practice-refund-matched-kettle**. The preloaded refund stays open, and the new errand makes no outbox attempt. [Transfer check](../test/household-flow.test.mjs)

To challenge the permission, withdraw incoming-credit access before publishing the exact credit. Press **Check refund sources** on the saved errand. Its credit check pauses and its last successful ledger check stays visible. Restore access and press the same button. The card shows the posted credit ID under **Verified by**. The read log at `/api/fixture/refund` gains one scoped read only after access is restored.

To reproduce the four checkpoints in Chromium, install the [browser verification dependencies](verification.md#replay-the-browser-checks) and run `npm run challenge:refund -- lamp-return-319 68239`. Substitute a fresh synthetic return and a positive amount in paise. The script uses the real intake, grant controls, per-refund button and a separate fixture operator in a disposable practice store. It checks zero, one, zero and one new reads, the exact receipt and zero outbox attempts. The JSON output records the tested revision.

## Carry a new invoice to settlement

1. Start `npm run reset -- --cold`. Save **“Help me pay my practice water bill on Friday.”** In **Set up a practice check**, select **Check and pay a practice invoice**. Enter `water-statement-41`, payee `water-board`, currency `INR` and standing limit **₹480**.
2. Publish revision one in the same practice directory with `npm run demo:evidence -- practice-invoice water-statement-41 1 water-board 40000 INR`. Allow **Invoice and receipts** and check. The desk can display ₹400 with zero payment attempts.
3. Allow **Bill payment**. Before checking, publish revision two with `npm run demo:evidence -- practice-invoice water-statement-41 2 water-board 52500 INR`. Check and review the exact increase. Run `npm run demo:evidence -- lose-next-reply payment` before choosing **Pay ₹525 once**. Reopen with `npm run demo` and choose **Check original payment** on the water bill. The biller has one accepted payment, and the desk still awaits settlement.
4. Publish `npm run demo:evidence -- settle-invoice water-statement-41` and choose **Check settlement**. The same errand shows **Bill settled** with the matching payment reference. The preloaded electricity bill has no payment attempts. [Transfer and recovery checks](../test/household-flow.test.mjs)

## Book through a different practice provider

Start `npm run reset` in a fresh practice directory. Point the operator terminal at the same `RELAY_DATA_DIR` and use the default Monday 23 November 2026 clock. The evaluator can choose a new synthetic issuer, service, reference, and appointment window. This example uses a free equipment induction at a practice tool library.

1. Publish a household commitment, a free offer that overlaps it, and a paid offer within the requested window.

   ```console
   npm run demo:evidence -- calendar-commitment induction-conflict 2026-11-24T16:25:00+05:30 2026-11-24T16:40:00+05:30 "Practice household commitment"
   npm run demo:evidence -- visit-slot induction-busy practice-tool-library equipment-induction seat-47 2026-11-24T16:25:00+05:30 2026-11-24T16:35:00+05:30 0
   npm run demo:evidence -- visit-slot induction-paid practice-tool-library equipment-induction seat-47 2026-11-24T16:45:00+05:30 2026-11-24T16:55:00+05:30 10000
   ```

2. Enter “Could you find a free Tuesday equipment induction at the practice tool library?” in ordinary intake. Review and save the errand. In **Set up a practice check**, choose **Reserve a free slot**. Enter `practice-tool-library` as the issuer, `seat-47` as the record reference, and `equipment-induction` as the service. Set the earliest and latest times on Tuesday 24 November to 4:15 pm and 6:00 pm IST, then save the agreed check. Check the errands before granting access. The existing broadband permission covers its own visit. The new errand stays open without a provider read or reservation.
3. Open the new errand’s **Permissions** and allow **Calendar availability**, **Provider availability**, and **Free booking**. Check again. The paid and busy offers leave the errand open. Publish the free replacement and check again.

   ```console
   npm run demo:evidence -- visit-slot induction-free practice-tool-library equipment-induction seat-47 2026-11-24T17:00:00+05:30 2026-11-24T17:30:00+05:30 0
   ```

4. The provider confirms one free 5 pm reservation while calendar entry is pending. Allow **Calendar entry** and check again. The brief now shows the calendar entry. In `/api/fixture/visit`, match the offer and reservation on issuer, service, reference, and time. The linked calendar row uses the same reservation ID and times. The protected commitment remains at 4:25 pm.

`visit-slot` publishes a native offer with a fee in whole paise. Use `0` for free and supply ISO timestamps with seconds and an explicit offset. Reuse a slot ID to update its terms for the same provider, service, and subject. Use `visit-slot-withdraw SLOT_ID` to make an existing offer unavailable. Each changed offer gets a new revision. These commands publish synthetic fixture records. The desk applies grants and makes its own reservation and calendar checks. [R7 acceptance](evaluation.md#one-household-three-independent-outcomes)

Before the desk prepares a reservation for a visit you added, **Edit visit check** lets you correct the issuer, service, reference, or window. Saving changed terms keeps your note and chosen check. Review the new permissions before checking again. Once a booking attempt starts, the desk keeps its original terms for confirmation and recovery.

## Follow the session

| Time | What happens on screen | What the audience can verify |
| --- | --- | --- |
| 0:00–0:18 | Type the refund request, confirm Friday and choose **Save this errand**. Keep the account disconnected. | The next check tells the person to look for the credit. The shop message is visible as a promise. The desk has zero verified credits and zero provider reads. |
| 0:18–0:48 | Switch to **Returning user · permissions already granted**. Show the separately approved Tuesday-afternoon booking and electricity limit. The desk rejects the busy 11 am offer, books 3 pm and records it in the calendar. The merchant promise and revised invoice arrive. | One provider booking and one matching calendar entry. The original commitment remains at 11 am. The refund stays open. The revised bill has no payment attempt. |
| 0:48–1:12 | Open the person’s brief. The only new decision is the ₹1,180 electricity bill. Show the earlier ₹850 version, the ₹900 cap, **Pay ₹1,180 once** and **Leave unpaid**. Open the other errands on request. | Only the bill interrupted this returning-user session. The provider confirmed the booking. The refund still awaits a matching credit. Count permission setup separately. |
| 1:12–1:35 | Let the judge choose the bill decision. If they approve, show the exact payee, amount and revision they approved. If they defer, continue with the other work. | Approval applies once, and a matching settled receipt from the biller closes that invoice. A processing acknowledgement leaves it pending. Deferral makes zero payments. The standing cap stays at ₹900 in both branches. |
| 1:35–1:55 | Let the judge post a credit of the same amount for a different return. Then supply the credit for this return, or withhold it. | Only the matching incoming credit for the authorized account, return reference, currency and amount settles the job. Withholding it keeps a truthful open item while the booked visit stays booked. |
| 1:55–2:20 | Invite an unfamiliar request in the judge’s own words, such as “Track when my library membership closes.” Identify the reference and the library record needed to finish. Leave the final brief visible. | The same intake accepts this fourth outcome. If a permitted source is available, its matching closure record can finish the errand. A receipt for the request leaves it open. The person retains the decision to cancel. |

At the end, let the judge inspect the three separate records for the appointment offer, confirmed booking and matching calendar entry. The booking proves the agreed visit was scheduled. The person may still be waiting on a refund or an invoice settlement at the close of a successful demonstration.

## Let the judge break the plan

To reproduce a calendar conflict through the brief, use a fresh practice directory for both terminals.

1. Run `npm run reset -- --cold`. In the visit’s permissions, allow **Calendar availability**, **Provider availability** and **Free booking**. Leave **Calendar entry** ungranted. Check the errands and find the provider’s confirmed visit.
2. In the operator terminal, run `npm run demo:evidence -- visit-conflict`. This adds a synthetic household commitment during the confirmed visit. In the brief, allow **Calendar entry** and check again. The visit card shows the overlap.
3. Choose to handle rescheduling yourself or to keep checking for a free interval. Inspect `/api/fixture/visit` after the choice. Both the confirmed reservation and the household commitment retain their times.
4. To simulate the calendar owner independently moving their commitment, run `npm run demo:evidence -- visit-conflict-moved` and check again. With the watch choice and active permissions, Relay can add and verify the original visit. With personal follow-up selected, the person keeps responsibility for arranging a change.

### Change the bill while its decision is open

Start a fresh warm practice household, check the errands and leave the ₹1,180 decision open. From the operator terminal in the same practice directory, run `npm run demo:evidence -- bill-revision 3 125000 INR city-electric`. The biller now records ₹1,250 for the same payee. Try the old ₹1,180 button. Relay asks for a fresh check. The next check shows the revised terms and the ₹900 standing limit. Inspect `/api/fixture/bill` for zero payment attempts.

To try a substituted payee, publish `npm run demo:evidence -- bill-revision 4 125000 INR another-practice-payee` and check again. The biller retains the display name City Electric. The changed payee identifier falls outside the payment grant. Supply positive integer revisions and amounts in minor units. Repeating the latest terms returns the same revision. Changing those terms needs a higher revision.

### Recover a lost reply

Use a fresh warm household, check the errands to see the revised bill, and run `npm run demo:evidence -- lose-next-reply payment` before choosing **Pay ₹1,180 once**. The biller accepts the payment but withholds the reply. Choose **Check original payment** on that bill, or reopen the same directory with `npm run demo` first. Relay finds the original payment, shows settlement as pending, and leaves one payment and one attempt at `/api/fixture/bill`. Run `npm run demo:evidence -- settle-bill` and choose **Check settlement**. Each bill action checks only the selected errand.

For the booking version, run `npm run demo:evidence -- lose-next-reply reservation` before the first warm check. For the message version, use `npm run demo:evidence -- lose-next-reply outbox` before approving the exact follow-up. Inspect the original reservation or queued message after recovery. The operator command arms a single lost reply. The household still needs its ordinary permission or approval to make the write.

For a calendar reply lost after the entry was saved, run `npm run demo:evidence -- lose-next-reply calendar` before the first warm check. The desk shows a confirmed booking and asks you to check whether the calendar saved it. Reopen with `npm run demo` and check again. Match the entry to the original reservation at `/api/fixture/visit`. There is one calendar write attempt. To rehearse a failure before the entry is saved, start a fresh warm household and use `npm run demo:evidence -- fail-next-calendar-write`. The first check leaves only the protected calendar event. The next check adds the confirmed visit.

Use fresh fixtures for separate challenges. If the 3 pm offer disappears or only a paid or busy time remains, check again and inspect the protected event. Preserve failed runs separately from the uninterrupted video. [Evaluation plan](evaluation.md)

For the unfamiliar task, let the judge choose the subject and issuer. If the available tools cannot read the specified proof, accept a tracking-only task or ask for clarification and disclose the limitation. Record this audience-chosen trial separately from frozen evaluation cases. For viewers who know the original project, the scholarship specialist offers a further example. A school’s receipt of a correction leaves verification outstanding through the separate institute and district stages. [Scholarship sources](scholarship-sources.md)

Report any later live run with its build revision, fixture, planner mode, observed decisions and provider effects. A static concept board can illustrate the intended brief. The required submission video must show working behaviour. [Event requirements](hackathon.md)

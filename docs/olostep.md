# Check a public scholarship notice with Olostep

A student whose school has verified a scholarship application needs to know when to follow up with the district. In the Ministry's 1 October release, 30 November was the district deadline. In the 31 October release it became the institute deadline, and the district deadline moved to 15 December. Relay shows each date together with the office responsible for it. Only a matching district-issued receipt can establish district verification for an individual practice application. [1 October Ministry release](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2317657&lang=1&reg=3) · [31 October Ministry release](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330936&lang=1&reg=1)

**See the change in 33 seconds.** The clip opens with the live Olostep read, then shows the archived notices and a fictional application. In the browser replay, compare the passages yourself and try a district receipt for the wrong application. [Watch the clip](https://cdn.jsdelivr.net/gh/Junaid2-7777/relay-desk@23b94d9e6ee95fcf1dc488749845da63f5a75278/docs/media/relay-desk-olostep-evidence.mp4) · [Try the scholarship case](https://relay-desk-site.vercel.app/practice/#scholarship)

## Reproduce the comparison

Open the practice desk with `npm run reset`. Click **Source checks**, then **Compare notices** to see the archived evidence. Stop the desk and use `npm run demo:sources -- --reset` with `OLOSTEP_API_KEY` in the ignored `.env` for the live comparison. Each edition shows its institute and district dates, exact passages and a link to the original notice. Editions appear as each read finishes. To retry one edition, use its own button.

The practice desk keeps live and replay results separate across reloads. Expand **Last confirmed district deadline** to inspect the saved passage after a failed or inconclusive check. If the newer edition is unavailable, saving a new follow-up requires a successful recheck. Any application reference and check date you typed stay in the open tab. A confirmed newer district date is enough to start a follow-up even if the earlier edition is still loading or unavailable.

Enter a synthetic application reference and choose your own next check date. The form names the public deadline you are pinning. Existing follow-ups retain their original passage. On the saved errand, allow **Issuer receipt** and select **Check district receipt** to check just that application. If a reply is lost, retry the same check to recover its result. Only the district's matching record can complete verification. [Reproduce the receipt sequence](demo.md#compare-the-public-deadline)

From the repository root, run one check for each release. The default CLI uses archived excerpts and labels each result `replay`. Each result includes the edition, public URL, date checked and the separately identified stage deadlines and passages.

```sh
node scripts/olostep-notice.mjs pib-2317657
node scripts/olostep-notice.mjs pib-2330936
```

For a live check, supply `OLOSTEP_API_KEY` in the process environment and add `--live`. When using a local environment file, Node can load it with `node --env-file=.env scripts/olostep-notice.mjs --live pib-2330936`. Each command checks one registered public URL through the Olostep Scrapes API. The `olostep` result contains the matched passage verbatim, including its whitespace. [Olostep Scrapes API](https://docs.olostep.com/api-reference/scrapes/create)

```sh
node scripts/olostep-notice.mjs --live pib-2317657
node scripts/olostep-notice.mjs --live pib-2330936
```

## Live observations

On 2 December 2026, the live adapter retrieved the two registered URLs and accepted all four stage passages. The earlier district-only run and the later two-stage run took place separately.

| Ministry release | Two-stage check (IST) | Institute verification | District verification |
| --- | --- | --- | --- |
| 1 October · PIB 2317657 | 18:10:58 | 15 November 2026 | 30 November 2026 |
| 31 October · PIB 2330936 | 18:10:58 | 30 November 2026 | 15 December 2026 |

Some subsequent checks timed out. A rerun of the updated adapter on 3 December retrieved both registered releases with the same four dates. The 31 October release completed at 00:49:01 IST and the 1 October release at 00:49:09 IST. A later Ministry announcement can revise the schedule again. [Historical notice series](scholarship-sources.md#nmmss-timeline)

On 4 December the live Scrapes adapter retrieved the later release at 15:03:33 IST and the earlier release at 15:03:39 IST. It found all four dates again. The two saved adapter responses include the original URL, release date, check time and exact passage for each office. [Inspect the live responses](olostep-live-checks.json)

The sponsor clip uses an earlier live Olostep capture for the district dates and a labeled replay of the current app for the two-stage workflow. [Sponsor clip and transcript](demo.md#compare-the-public-deadline)

## Authored benchmark

Run `npm run benchmark:notices` to exercise the production adapter against 12 authored Scrapes responses. Cases include missing stages, conflicting table and prose dates, a mislabeled stage, a different scheme year or release, an impossible date, a substituted URL and an unavailable provider. The run checks which dates were accepted, that each quote uses the expected authority, and that requests contain only a registered URL and the text format.

All 12 cases passed on Node 24 and 26 with zero unsupported dates and zero external requests. CI retains every expected and observed result plus the fixture hash. [Authored cases](../fixtures/scholarship/olostep-benchmark.json) · [Verification workflow](../.github/workflows/verify.yml)

## What the check reads

The server sends a fixed Ministry URL and a request for plain text to Olostep. Household notes, names, applications, calendars, receipts and grants stay outside the request. Relay checks the returned URL and looks for the Ministry, scheme, release ID and academic year. It reads each stage and checks for disagreement in the recaps. Missing or ambiguous evidence returns `needs-review` for the affected stage. A confirmed district date remains available for the district follow-up when only the institute date needs review. Olostep timeouts stay visible until the person retries, and simultaneous requests for the same edition share one in-flight read. [Adapter](../src/olostep.mjs) · [Tests](../test/olostep.test.mjs)

Homingo lists a useful working Olostep integration and a LinkedIn or X post tagging Olostep as requirements for the sponsor award. Olostep selects winners from those posts. [Organizer’s sponsor requirements](https://hackathon.homingo.co.in/prizes)

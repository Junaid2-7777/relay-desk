# Check a public scholarship notice with Olostep

A student whose school has verified a scholarship application needs to know when to follow up with the district. The Ministry of Education moved the 2026–27 NMMSS district verification deadline from 30 November to 15 December. Compare the two releases to see what changed. Only a district-issued case receipt establishes whether a particular application passed district verification. [1 October Ministry release](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2317657&lang=1&reg=3) · [31 October Ministry release](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330936&lang=1&reg=1)

## Reproduce the comparison

Open the practice desk with `npm run reset`. Click **Source checks**, then **Compare notices** to see the archived evidence. Stop the desk and use `npm run demo:sources -- --reset` with `OLOSTEP_API_KEY` in the ignored `.env` for the live comparison. The results sit side by side after the explicit check. Each includes the edition, district date, exact passage and original notice link.

The practice desk retains the last retrieved editions when you reopen the session and keeps live and replay results separate. Once both releases display, choose a synthetic application reference and your own next check date. Saving pins the newer notice's exact evidence and date to the follow-up. The separate **Issuer receipt** grant enables a lookup for that application at the practice district office. Only the district's matching record can complete verification. [Reproduce the receipt sequence](demo.md#compare-the-public-deadline)

From the repository root, run one check for each release. The default CLI uses archived excerpts and labels each result `replay`. Each result includes the selected edition, public URL, date checked, district deadline and supporting words.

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

On 2 December 2026 the two live checks returned HTTP 200 for each source page, the exact registered URL and its district verification row. Both Olostep responses reported `from_cache: false`.

| Ministry release | Checked (UTC) | District date in that edition |
| --- | --- | --- |
| 1 October · PIB 2317657 | 06:39:36 | 30 November 2026 |
| 31 October · PIB 2330936 | 06:39:39 | 15 December 2026 |

These observations apply to the two dated editions. A later Ministry announcement can revise the schedule again. The [scholarship source register](scholarship-sources.md#nmmss-timeline) tracks the historical series.

## What the check reads

The server sends a fixed Ministry URL and a request for plain text to Olostep. Household notes, names, applications, calendars, receipts and grants stay outside the request. Relay checks the returned URL and looks for the Ministry, scheme, release ID and academic year. It reads the district row and checks other occurrences of the district deadline in the page text for disagreement. A missing or ambiguous passage returns `needs-review` with an empty deadline. A failed live fetch reports an error. Neither action alters an errand, permission or individual verification stage. [Adapter](../src/olostep.mjs) · [Tests](../test/olostep.test.mjs)

Homingo lists a useful working Olostep integration and a LinkedIn or X post tagging Olostep as requirements for the sponsor award. Olostep selects winners from those posts. [Organizer’s sponsor requirements](https://hackathon.homingo.co.in/prizes)

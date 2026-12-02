# Identify the company behind a follow-up

A bill can show a brand, a trading name or an older company name. In the practice desk, use **Source checks** to look up a sample biller with Crustdata. Choose a company as a lead, then start a synthetic follow-up in the normal intake and review it before saving. The lookup can help route the question. The invoice and its issuer still establish what is owed.

## Try a public company lookup

Start the ordinary practice desk with `npm run reset -- --cold` for the labeled, offline replay. To try a live lookup, set `CRUSTDATA_API_KEY` in the ignored `.env` and start `npm run demo:sources -- --reset --cold`. Under **Source checks**, choose one of the sample billers and run the lookup explicitly.

The practice options map to the public domains `airtel.in` and `tataplay.com`. Relay sends the selected registered domain to Crustdata's Company Identify API. The adapter keeps company names on the expected domain and displays public site links from the selected entry. A single domain can still produce several company names. Choose the appropriate lead before starting an errand.

The resulting note goes through the standard review and save flow. The company lookup supplies a lead and the practice provider records supply case proof. The API receives the registered company domain and lookup settings only. [Company Identify API](https://docs.crustdata.com/company-docs/identify/introduction) · [Evidence contract](architecture.md#one-delegation-record)

## Observed live

On 2 December 2026, Crustdata returned **Tata Play Ltd** and **Tata Sky Ltd** for the same `tataplay.com` domain. It also returned a company on a different domain during the Airtel lookup. The desk retained **Airtel Business** on the requested domain. The initial two-domain probe reported 0.4 credits used. [Lookup tests](../test/crustdata.test.mjs)

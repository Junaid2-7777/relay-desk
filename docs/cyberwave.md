# Check the equipment before a broadband visit

A household preparing for a broadband technician can check whether the practice equipment twin recently reported connecting or disconnecting. A disconnect gives the person time to check the equipment before the visit. Only the appointment provider and calendar can establish that the visit was booked.

## Try the offline rehearsal

Start `npm run demo` with both Cyberwave variables below unset. In the practice desk, open **Source checks** and choose **Check equipment connection**. The result is labeled **replay**. A synthetic Cyberwave-format receipt reports that the equipment disconnected at 8:58 am IST on 23 November 2026. The rehearsal check takes place at 9 am IST. Reload the desk to see the saved check and the event with their separate timestamps. [Practice desk](build.md#run-the-local-build)

## Check a Cyberwave twin

1. Choose one synthetic equipment twin in a dedicated Cyberwave practice workspace. Copy the twin UUID from its detail page. In **Workspace Settings → Tokens**, create a service token with the **Reader** role in that workspace. [Cyberwave token scopes](https://docs.cyberwave.com/feature-reference/api-tokens) · [Working with digital twins](https://docs.cyberwave.com/feature-reference/digital-twins)
2. Set `CYBERWAVE_API_KEY` to that token and `RELAY_CYBERWAVE_TWIN_UUID` to the chosen UUID in the ignored `.env` or the environment of the local practice server. Restart with `npm run demo:sources`. A partial configuration shows an unavailable check.
3. Open **Check equipment connection**. In live mode the desk sends one bearer-authenticated `GET /api/v1/twins/{uuid}/connection-history?limit=1` to `api.cyberwave.com` for that click. It uses the current clock. No background poll, device command, calendar write or reservation follows. [Cyberwave REST contract](https://api.cyberwave.com/api/v1/openapi.json)

The local endpoint is `POST /api/errands/demo-visit/equipment-connection`. It takes an empty JSON object and uses the practice desk session. The server supplies the twin ID. The response carries the check result and the timestamps for the latest check, last successful read and last reported connection change when available. Relay stores these scoped observations on the practice desk. Every live check uses the same single provider read.

| Latest provider evidence | What the desk shows |
| --- | --- |
| A matching `connected` event at most 15 minutes old | The twin reported connecting at the displayed event time. |
| A matching `disconnected` event at most 15 minutes old | The twin reported disconnecting. Check the equipment before the visit. |
| An older event, `telemetry_start`, `telemetry_end`, missing history, a different twin or a future timestamp | Connection status unknown. An older matching event retains its timestamp so the person can see its age. |
| An authorization error, timeout, malformed response body or service outage | Connection check unavailable. A failed live read keeps its live label. |

The fifteen-minute window is Relay Desk's practice rule. A connection event reports a transition at one instant. Telemetry start and stop report when a driver publishes data in a session. A quiet twin can return unknown even if the equipment continues working. [Cyberwave telemetry lifecycle](https://docs.cyberwave.com/api-reference/mqtt/main#telemetry-lifecycle)

On an outage, **Latest check** records the failure and **Last successful read** keeps the previous read's time. **Last reported connection change** keeps the earlier supported transition as a dated observation. A successful read with an empty history advances the successful-read time and displays an unknown connection state. Reloading shows the saved observation without a new provider call. The saved observations are scoped to the desk, the twin and the mode. A practice reset starts a new scope.

Run `node --test test/cyberwave.test.mjs test/equipment-evidence.test.mjs` for the deterministic replay, request scope, restart and failure checks. Local responses simulate a connection event, a provider outage and a successful response with empty history. The test reads the native synthetic appointment records before and after those checks to verify zero appointment effects.

## Hosted observation

On 2 December 2026, a Reader credential for the dedicated **Relay Desk Practice** workspace retrieved the connection history of the synthetic server twin in **Broadband Equipment Rehearsal**. Cyberwave returned HTTP 200 with no stored connection events. The desk displayed an unknown connection state, and the saved observation appeared again when the source panel loaded. The live check and subsequent panel load used one Cyberwave request in total. A separate one-shot operator test received an MQTT acknowledgement for a synthetic event. The history still showed zero events when read back. A stored event is needed to demonstrate a positive live connection state. [Cyberwave REST contract](https://api.cyberwave.com/api/v1/openapi.json) · [Telemetry lifecycle](https://docs.cyberwave.com/api-reference/mqtt/main#telemetry-lifecycle)

## Hack Days entry

On 4 December 2026 at 14:56 IST a live check of the same practice twin returned an unknown connection state and no qualifying event timestamp. The project was submitted on 4 December. The original referral signup is unconfirmed.

The organizer lists a best-use award of 100 Cyberwave credits worth €100. Its rules ask entrants to sign up using the Hack Days link, use Cyberwave in the project and submit from their participant dashboard. The offline rehearsal demonstrates the integration behavior. Confirm sign-up, hosted use and submission separately when reporting eligibility. [Official prizes and Cyberwave signup link](https://hackathon.homingo.co.in/prizes)

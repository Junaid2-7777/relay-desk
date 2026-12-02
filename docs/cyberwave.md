# Check the equipment before a broadband visit

A household preparing for a broadband technician can check whether the practice equipment twin recently reported connecting or disconnecting. A disconnect gives the person time to check the equipment before the visit. Only the appointment provider and calendar can establish that the visit was booked.

## Try the offline rehearsal

Start `npm run demo` with both Cyberwave variables below unset. In the practice desk, open **Source checks** and choose **Check equipment connection**. The result is labeled **replay**. A synthetic Cyberwave-format receipt reports that the equipment disconnected at 8:58 am IST on 23 November 2026. The rehearsal check takes place at 9 am IST. Repeating it shows the same event. The receipt stays separate from the visit's status and permissions. [Practice desk](build.md#run-the-local-build)

## Check a Cyberwave twin

1. Choose one synthetic equipment twin in a dedicated Cyberwave practice workspace. Copy the twin UUID from its detail page. In **Workspace Settings → Tokens**, create a service token with the **Reader** role in that workspace. [Cyberwave token scopes](https://docs.cyberwave.com/feature-reference/api-tokens) · [Working with digital twins](https://docs.cyberwave.com/feature-reference/digital-twins)
2. Set `CYBERWAVE_API_KEY` to that token and `RELAY_CYBERWAVE_TWIN_UUID` to the chosen UUID in the ignored `.env` or the environment of the local practice server. Restart with `npm run demo:sources`. A partial configuration shows an unavailable check.
3. Open **Check equipment connection**. In live mode the desk sends one bearer-authenticated `GET /api/v1/twins/{uuid}/connection-history?limit=1` to `api.cyberwave.com` for that click. It uses the current clock. No background poll, device command, calendar write or reservation follows. [Cyberwave REST contract](https://api.cyberwave.com/api/v1/openapi.json)

The local endpoint is `POST /api/errands/demo-visit/equipment-connection`. It takes an empty JSON object and uses the practice desk session. The server supplies the twin ID. The note, visit details, provider records and calendar stay local. The response contains the source, mode, interpretation, time of the check, time of the matching event when available, and a short explanation. The token, UUIDs and event metadata stay out of it.

| Latest provider evidence | What the desk shows |
| --- | --- |
| A matching `connected` or `telemetry_start` event at most 15 minutes old | The twin reported connecting or starting a telemetry session at the displayed event time. |
| A matching `disconnected` event at most 15 minutes old | The twin reported disconnecting. Check the equipment before the visit. |
| An older event, `telemetry_end`, missing history, a different twin or a future timestamp | Connection status unknown. An old matching event retains its event time so the person can see its age. |
| An authorization error, timeout, malformed response body or service outage | Connection check unavailable. A failed live read keeps its live label. |

The fifteen-minute window is Relay Desk's practice rule. A connection event reports a transition at one instant. A quiet twin can consequently return unknown even if the equipment continues working. The booking and calendar permissions remain with their respective owners. [Telemetry event time](https://docs.cyberwave.com/feature-reference/telemetry-event-time)

Run `node --test test/cyberwave.test.mjs` for the deterministic replay, request scope, clock and failure checks. The tests supply local responses for Cyberwave. To demonstrate the hosted integration, show an actual live-mode read for the chosen practice twin and inspect its matching event in Cyberwave.

## Hosted observation

On 2 December 2026, a Reader credential for the dedicated **Relay Desk Practice** workspace retrieved the connection history of the synthetic server twin in **Broadband Equipment Rehearsal**. Cyberwave returned HTTP 200 with no stored connection events. The desk showed an unknown connection state, and the practice visit and permissions stayed unchanged. A separate one-shot operator test received an MQTT acknowledgement for a synthetic event. The history still showed zero events when read back. A stored event is needed to demonstrate a positive live connection state. [Cyberwave REST contract](https://api.cyberwave.com/api/v1/openapi.json) · [Telemetry lifecycle](https://docs.cyberwave.com/api-reference/mqtt/main#telemetry-lifecycle)

## Hack Days entry

The organizer lists a best-use award of 100 Cyberwave credits worth €100. Its rules ask entrants to sign up using the Hack Days link, use Cyberwave in the project and submit from their participant dashboard. The offline rehearsal demonstrates the integration behavior. Confirm sign-up, hosted use and submission separately when reporting eligibility. [Official prizes and Cyberwave signup link](https://hackathon.homingo.co.in/prizes)

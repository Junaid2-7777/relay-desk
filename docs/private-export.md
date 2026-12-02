# Download your private errands

After saving an errand in the private desk, choose **Download private errands** below the list. This saves `relay-desk-private-YYYY-MM-DD.json` to your computer. The date in the filename is the UTC export date. The file contains the words you saved, including any personal information in your notes and drafts.

## Read the file

The top-level `format` is `relay-desk-private`, `version` is the number `1`, and `exportedAt` is a UTC timestamp. `errands` lists your private records in their original save order, oldest first. The endpoint returns an empty list if called before the first save.

| Fields on each errand | Meaning |
| --- | --- |
| `id`, `revision`, `kind` | The stable local errand ID, saved revision and kind. |
| `note`, `goal`, `owner` | The original saved note, the current goal and the owner label if one was recorded. |
| `checkDate`, `merchantDeadline` | Calendar dates in `YYYY-MM-DD` format. An unknown date is `null`. |
| `status`, optional `stoppedStatus` | The current tracking state and, for a stopped errand, its state before tracking stopped. |
| `updates` | Your follow-up entries in save order. Each has an `id`, exact `text` and UTC `recordedAt` timestamp. |
| `draft` | Your most recently saved draft with its exact `text` and `draftRevision`. A `null` value means you have never saved a draft for this errand. Line breaks and surrounding spaces survive JSON decoding. |
| `resolutionHistory` | Your decisions in order. Each entry has a `choice` of `resolve` or `reopen`, `source` of `user`, the resulting `revision`, a UTC `recordedAt` timestamp and a `reportedOn` calendar date. A resolution may include your account in `text`. |

A `resolved` status records your report about the outcome. The download reads one consistent SQLite snapshot of your personal records. Practice errands, provider evidence, permission grants, and application credentials are outside this format.

## Local download request

The private desk serves `GET /api/private/export` with the current `X-Relay-Desk` value from `GET /api/desk`. The response is a UTF-8 JSON attachment with `Cache-Control: no-store`. A missing or stale desk context returns HTTP 409. The practice servers return HTTP 404 for this route. The export reads the local database and makes zero external requests. [Export acceptance checks](../test/private-export.test.mjs)

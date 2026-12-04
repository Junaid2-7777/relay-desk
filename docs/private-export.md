# Download and restore your private errands

The download button below the private desk names the total number of errands it will include. The hint counts hidden and stopped items. Choosing it saves `relay-desk-private-YYYY-MM-DD.json` to your computer. The date in the filename is the UTC export date. Anyone with the file can read the words you saved, including personal information in your notes and drafts.

## Read the file

The top-level `format` is `relay-desk-private` and `exportedAt` is a UTC timestamp. Version 1 contains the original fields. A check date chosen with an update requires version 2 or later. Version 3 adds completion conditions and report time zones. Version 4 adds personal INR refund tracking. `errands` lists your private records in their original save order, oldest first. The endpoint returns an empty list if called before the first save.

| Fields on each errand | Meaning |
| --- | --- |
| `id`, `revision`, `kind` | The stable local errand ID, saved revision and kind. |
| `note`, `goal`, `owner` | The original saved note, the current goal and the owner label if one was recorded. |
| Optional `doneWhen` | What you said would settle the errand. It stays with the note when you resolve or reopen it. |
| Optional `privateRefund` | The return reference, INR currency and expected amount in paise. Each credit or correction keeps its receipt reference, amount in paise, personal attribution, revision and UTC recording time. The most recent amount per receipt counts toward the total. |
| `checkDate`, `merchantDeadline` | Calendar dates in `YYYY-MM-DD` format. An unknown date is `null`. |
| `status`, optional `stoppedStatus` | The current tracking state and, for a stopped errand, its state before tracking stopped. |
| `updates` | Your follow-up entries in save order. Each has an `id`, exact `text` and UTC `recordedAt` timestamp. From version 2, an update can also include the `nextCheckDate` you chose when saving it. |
| `draft` | Your most recently saved draft with its exact `text` and `draftRevision`. A `null` value means you have never saved a draft for this errand. Line breaks and surrounding spaces survive JSON decoding. |
| `resolutionHistory` | Your decisions in order. Each entry has a `choice` of `resolve` or `reopen`, `source` of `user`, the resulting `revision`, a UTC `recordedAt` timestamp and a `reportedOn` calendar date. A resolution may include your account in `text`. Events recorded outside the Kolkata time zone include their `timeZone` and require version 3. |

A `resolved` status records your report about the outcome. The download reads one consistent SQLite snapshot of your personal records. Practice errands, provider evidence, permission grants, and application credentials are outside this format.

The receiving desk keeps its own time zone. Restored check dates and report dates retain the calendar days you chose. The receiving desk uses its local day to decide which errands are due.

## Local download request

The private desk serves `GET /api/private/export` with the current `X-Relay-Desk` value from `GET /api/desk`. The response is a UTF-8 JSON attachment with `Cache-Control: no-store`. A missing or stale desk context returns HTTP 409. The practice servers return HTTP 404 for this route. The export reads the local database and makes zero external requests. [Export acceptance checks](../test/private-export.test.mjs)

## Stop or delete an errand

**Stop tracking** keeps the private record and its history. Choose **Resume tracking** to bring it back.

To correct an accidental paste, choose **Edit errand** and open **Correct the saved note**. You can also edit the goal and completion condition. Check other fields or history for copied words. To remove only a saved message, open **Draft a follow-up**, then **Remove saved draft** and **Confirm draft removal**. Future downloads carry the corrected note and omit the removed message.

For removal, open **Delete this errand**, choose **Review deletion**, and check the title and counts. **Keep errand** cancels. **Delete from this desk** removes the note, its updates, draft and reports from the saved list and future backups. A change in another tab requires a fresh review. Relay retains the errand ID and a confirmation hash so a delayed save request cannot recreate the text.

Copies already downloaded still contain the original text. You can delete those files yourself or deliberately bring the errand back by previewing and restoring an older backup.

## Restore a private backup

1. Start the private desk. Open **Restore from a backup** below the errands list, including on an empty desk.
2. Choose the JSON file and select **Preview backup**. The preview counts errands to add, identical copies already saved, and differing copies where the desk will use its own saved version. Selecting a file or previewing it leaves the saved list untouched.
3. Select **Restore** to add the previewed errands. The original notes, current goals and check dates, latest drafts, updates and resolution reports are available in the usual desk views.

The restore accepts versions 1 through 4 up to 32 MiB with a maximum of 10,000 errands and 25,000 updates, resolution entries and personal credit reports combined. Keep the file somewhere private. It contains the saved text in plain form.

## Local restore requests

Send the UTF-8 JSON file as the body of `POST /api/private/restore/preview`, with `Content-Type: application/json` and the current `X-Relay-Desk` value. Use the same file and context with `POST /api/private/restore` and send the preview token in `X-Relay-Restore`. Apply adds the missing records in one local transaction. A conflict with a newer saved version requires a fresh preview. If the response is lost, retrying the identical approved request returns the original count without adding duplicates.

Both routes are available on the private desk. Practice returns HTTP 404. The restore format carries private text and user reports. It grants zero permissions and creates zero provider effects. [Restore tests](../test/private-restore-http.test.mjs) · [Store tests](../test/private-restore-store.test.mjs)

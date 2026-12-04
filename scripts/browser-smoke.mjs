import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { mondayBill, openBillFixture } from '../src/bill-fixture.mjs';
import { createPublicNoticeReader } from '../src/olostep.mjs';
import { openOutboxFixture } from '../src/outbox-fixture.mjs';
import { openRefundFixture, mondayRefund } from '../src/refund-fixture.mjs';
import { openReceiptFixture } from '../src/receipt-fixture.mjs';
import { createDeskServer } from '../src/server.mjs';
import { openVisitFixture } from '../src/visit-fixture.mjs';

const output = fileURLToPath(new URL('../.relay/verification/', import.meta.url));
const monday = '2026-11-23T09:00:00+05:30';
let browser;
before(async () => {
  await mkdir(output, { recursive: true });
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function openDesk(t, { name, width, householdMode = false, warm = true, notices, siteReadiness, planner, timezoneId = 'Asia/Kolkata' }) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-browser-'));
  const clock = { now: monday };
  const server = createDeskServer({ dataDir, clock: () => new Date(clock.now), householdMode, reset: householdMode, warm,
    notices, siteReadiness, planner });
  const errors = [];
  let context;
  t.after(async () => {
    try {
      if (context) {
        try {
          await context.tracing.stop({ path: join(output, `${name}.zip`) });
        } finally {
          await context.close();
        }
      }
      assert.deepEqual(errors, []);
    } finally {
      if (server.listening) {
        const closing = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closing;
      }
      await rm(dataDir, { recursive: true, force: true });
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'en-IN', timezoneId });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin);
  return { page, origin, clock, dataDir };
}

// Reach a control using the same tab order as a keyboard user.
async function tabTo(page, control) {
  await control.waitFor();
  for (let i = 0; i < 45; i++) {
    if (await control.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Keyboard navigation did not reach ${control}.`);
}

async function readLocal(page, origin, path) {
  const result = await page.request.get(origin + path);
  assert.equal(result.status(), 200);
  return result.json();
}

async function savePrivateErrand(page, { note, goal, checkDate }) {
  await page.getByLabel('Your errand', { exact: true }).fill(note);
  await page.getByRole('button', { name: 'Review errand' }).click();
  await page.getByLabel('What you want to happen').fill(goal);
  if (checkDate) await page.getByLabel('Your check date').fill(checkDate);
  await page.getByRole('button', { name: 'Save errand' }).click();
  const card = page.getByRole('article', { name: goal });
  await card.waitFor();
  return card;
}

test('personally report a split refund, correct a receipt and reopen its history', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-split-refund', width: 320 });
  const card = await savePrivateErrand(page, { note: 'The shop promised a refund on the lamp.', goal: 'Track my lamp refund' });
  await card.getByText('Track a refund in instalments', { exact: true }).click();
  await card.getByLabel('Return reference', { exact: true }).fill('LAMP-84');
  await card.getByLabel('Expected refund (INR)').fill('850.27');
  await card.getByRole('button', { name: 'Save refund details' }).click();
  const post = async (returnRef, receipt, amount) => {
    await card.getByLabel('Return reference on this credit').fill(returnRef);
    await card.getByLabel('Credit receipt reference').fill(receipt);
    await card.getByLabel('Credit amount (INR)').fill(amount);
    await card.getByRole('button', { name: 'Record this credit' }).click();
  };
  await post('LAMP-48', 'entry-A', '350.12');
  await card.getByText(/The return reference differs/).waitFor();
  await post('LAMP-84', 'entry-A', '350.12');
  await card.getByText('You reported ₹350.12 received. ₹500.15 remains.').waitFor();
  await post('LAMP-84', 'entry-A', '350.12');
  await card.getByText('Already recorded. The total is unchanged.').waitFor();
  await post('LAMP-84', 'entry-B', '500.15');
  await card.getByText('You reported the full ₹850.27 received.').waitFor();
  await card.getByText('Correct a credit', { exact: true }).click();
  await card.getByLabel('Receipt to correct').selectOption('entry-B');
  await card.getByLabel('Corrected amount (INR)').fill('499.15');
  await card.getByRole('button', { name: 'Save credit correction' }).click();
  await card.getByText('You reported ₹849.27 received. ₹1 remains.').waitFor();
  await page.reload();
  await card.getByText('Your reported refund credits', { exact: true }).click();
  await card.getByText('You corrected entry-B to ₹499.15.', { exact: false }).waitFor();
  await card.getByText('You reported entry-B at ₹500.15.', { exact: false }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const [saved] = (await readLocal(page, origin, '/api/desk')).errands;
  assert.equal(saved.status, 'open');
  assert.deepEqual(saved.evidence, []);
});

test('keep a repair open on a promise and carry its completion condition through a personal resolution', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-repair-condition', width: 390 });
  const note = 'The manager wrote “check on Tuesday.” Please check again in 3 days.';
  const condition = 'Run the tap and see that the cupboard stays dry.';
  const goal = 'Follow up on the sink leak';
  await page.getByLabel('Your errand', { exact: true }).fill(note);
  await page.getByRole('button', { name: 'Review errand' }).click();
  await page.getByLabel('What you want to happen').fill(goal);
  assert.equal(await page.getByLabel('Your check date').inputValue(), '2026-11-26');
  await page.getByLabel('Your check date').fill('2026-11-27');
  await page.getByLabel('Done when').fill('The plumber fixes the leak.');
  await page.getByRole('button', { name: 'Save errand' }).click();
  const card = page.getByRole('article', { name: goal });
  await card.getByRole('button', { name: 'Edit errand' }).click();
  await card.getByLabel('Done when').fill(condition);
  await card.getByRole('button', { name: 'Save changes' }).click();
  await card.getByText(condition, { exact: true }).waitFor();
  await card.getByText('Record what happened', { exact: true }).click();
  const update = 'The manager says the plumber will come tomorrow.';
  await card.getByLabel('New update').fill(update);
  await card.getByRole('button', { name: 'Save update' }).click();
  await card.getByText('Update saved on this computer.').waitFor();
  assert.equal((await readLocal(page, origin, '/api/desk')).errands[0].status, 'open');
  await card.getByText('Mark resolved', { exact: true }).click();
  await card.getByLabel('What did you see?').fill('I tested the tap. The cupboard stayed dry.');
  await card.getByRole('button', { name: 'Save resolution' }).click();
  await card.getByText('Resolved by you', { exact: true }).waitFor();
  await page.reload();
  await card.getByRole('button', { name: 'Reopen errand' }).click();
  await card.getByText('Record what happened', { exact: true }).click();
  await card.getByText(update, { exact: true }).waitFor();
  await card.getByText(condition, { exact: true }).waitFor();
  const { errands: [saved], grants, effects } = await readLocal(page, origin, '/api/inspect');
  assert.deepEqual([saved.status, saved.note, saved.checkDate, saved.doneWhen], ['open', note, '2026-11-27', condition]);
  assert.deepEqual(saved.resolutionHistory.map(row => [row.choice, row.source]), [['resolve', 'user'], ['reopen', 'user']]);
  assert.deepEqual(grants, []);
  assert.deepEqual(effects, []);
});

async function downloadPrivateBackup(page) {
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Download all \d+ private errands?$/ }).click();
  const download = await started;
  return { name: download.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await download.path()) };
}

test('a lost booking and a manual calendar handoff keep one provider reservation', { timeout: 60_000 }, async t => {
  const { page, origin, dataDir } = await openDesk(t, { name: 'visit-manual-handoff', width: 390, householdMode: true });
  const visits = openVisitFixture({ dataDir, clock: () => new Date(monday) });
  const visit = page.locator('#errand-demo-visit');
  const check = () => Promise.all([
    page.waitForResponse(response => response.url() === origin + '/api/checkpoint' && response.ok()),
    page.getByRole('button', { name: 'Check your errands' }).click()
  ]);
  try {
    visits.failNextReservationReply();
    await check();
    await visit.getByText('Booking result uncertain', { exact: true }).waitFor();
    visits.failNextCalendarWrite();
    await check();
    await visit.getByText('Entry awaiting confirmation', { exact: true }).waitFor();
    const [reservation] = visits.inspect().reservations;
    const event = { id: 'private-calendar-marker', start: reservation.start, end: reservation.end, title: 'Hidden household title' };
    visits.putCalendarEvent(event);
    await check();
    await visit.getByText('Visit booked · calendar conflict', { exact: true }).waitFor();
    const overlap = visit.locator('dt').filter({ hasText: /^Calendar conflict$/ }).locator('+ dd');
    assert.match(await overlap.textContent(), /3:00.*4:00.*IST/u);
    assert.doesNotMatch(await visit.textContent(), /Hidden household title/u);
    await visit.getByRole('button', { name: 'I’ll contact the provider' }).click();
    await visit.getByText('You’re handling this visit', { exact: true }).waitFor();
    await page.reload();
    await visit.getByText('You will contact the provider about this booking.').waitFor();
    visits.putCalendarEvent({ ...event, start: reservation.end, end: '2026-11-24T17:00:00+05:30' });
    await check();
    await visit.getByText('Entry awaiting confirmation', { exact: true }).waitFor();
    await visit.getByText('You’re handling this visit', { exact: true }).waitFor();
    const native = visits.inspect();
    assert.deepEqual(native.reservations, [reservation]);
    assert.equal(native.attempts.filter(row => row.operation === 'reserve').length, 1);
    assert.ok(!native.calendar.some(row => row.reservationId === reservation.id));

    visits.putCalendarEvent(event);
    await check();
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/visit-choice') && response.ok()),
      visit.getByRole('button', { name: 'Recheck when I run the desk' }).click()
    ]);
    visits.putCalendarEvent({ ...event, start: reservation.end, end: '2026-11-24T17:00:00+05:30' });
    await check();
    await visit.getByText('Confirmed in the practice calendar', { exact: true }).waitFor();
    const attempts = visits.inspect().attempts;
    visits.putCalendarEvent(event);
    await check();
    await visit.getByText(/The visit is already on the calendar/).waitFor();
    const overlapping = visits.inspect();
    assert.deepEqual(overlapping.attempts, attempts);
    assert.ok(overlapping.calendar.some(row => row.id === event.id));
    assert.ok(overlapping.calendar.some(row => row.reservationId === reservation.id));
  } finally { visits.close(); }
});

test('practice draft distinguishes a late credit from a recovered outbox entry', { timeout: 60_000 }, async t => {
  for (const outcome of ['credit', 'outbox']) {
    const { page, dataDir } = await openDesk(t, { name: `practice-draft-${outcome}`, width: 390, householdMode: true });
    const ledger = openRefundFixture({ dataDir });
    const outbox = openOutboxFixture({ dataDir });
    try {
      const card = page.locator('#errand-demo-refund');
      await card.getByRole('button', { name: 'Draft a follow-up' }).click();
      await card.getByText('Reloading discards these edits.', { exact: false }).waitFor();
      const words = 'Please check this fictional return.\nKeep these exact words.';
      await card.getByLabel('Unsaved practice draft').fill(words);
      if (outcome === 'credit') {
        await page.reload();
        await card.getByRole('button', { name: 'Draft a follow-up' }).click();
        assert.notEqual(await card.getByLabel('Unsaved practice draft').inputValue(), words);
        assert.deepEqual(outbox.inspect().messages, []);
        await card.getByLabel('Unsaved practice draft').fill(words);
        const { account, currency, amountMinor, reference } = mondayRefund;
        ledger.putCredit({ id: 'last-minute-credit', account, currency, amountMinor, returnReference: reference,
          direction: 'incoming', status: 'posted', postedAt: new Date(monday).toISOString() });
      } else {
        outbox.failNextReply();
        outbox.failNextReadback();
      }
      await card.getByRole('button', { name: 'Queue this draft in practice outbox' }).click();
      if (outcome === 'credit') {
        await card.getByText(/The matching credit arrived before queuing/).waitFor();
        assert.equal(await card.getByLabel('Unsaved practice draft').inputValue(), words);
        assert.deepEqual(outbox.inspect().attempts, []);
      } else {
        await card.getByRole('button', { name: 'Review pending follow-up' }).waitFor();
        await page.reload();
        await card.getByRole('button', { name: 'Review pending follow-up' }).click();
        assert.equal(await card.getByLabel('Original pending follow-up').inputValue(), words);
        await card.getByRole('button', { name: 'Check practice outbox' }).click();
        await card.getByText('Practice outbox receipt', { exact: true }).waitFor();
        await card.getByText(/Queued .* IST · simulator only/).waitFor();
        assert.equal(await card.getByLabel('Practice outbox entry').inputValue(), words);
        assert.equal(outbox.inspect().attempts.length, 1);
        assert.equal(outbox.inspect().messages[0].text, words);
      }
    } finally {
      ledger.close();
      outbox.close();
    }
  }
});

test('stop, back up, and explicitly delete one private errand', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-delete', width: 390 });
  const discard = await savePrivateErrand(page, { note: 'Synthetic paused refund', goal: 'The paused refund' });
  await savePrivateErrand(page, { note: 'Synthetic active repair', goal: 'The active repair' });
  await discard.getByRole('button', { name: 'Edit errand' }).click();
  await discard.getByText('Correct the saved note', { exact: true }).click();
  await discard.getByLabel('Saved note', { exact: true }).fill('A synthetic return is pending.');
  await discard.getByRole('button', { name: 'Save changes' }).click();
  await discard.getByRole('button', { name: 'Draft a follow-up' }).click();
  await discard.getByLabel('Local follow-up draft').fill('Synthetic accidentally pasted draft.');
  await discard.getByRole('button', { name: 'Save draft' }).click();
  await discard.getByText('Remove saved draft', { exact: true }).click();
  await discard.getByRole('button', { name: 'Confirm draft removal' }).click();
  await discard.getByText('Saved draft removed from this desk.', { exact: true }).waitFor();
  await page.reload();
  await discard.getByRole('button', { name: 'Draft a follow-up' }).click();
  assert.equal(await discard.getByLabel('Local follow-up draft').inputValue(), '');
  await discard.getByRole('button', { name: 'Stop tracking' }).click();
  await discard.getByRole('button', { name: 'Resume tracking' }).waitFor();
  await page.getByLabel('Show', { exact: true }).selectOption('open');
  await page.getByText(/Includes 1 hidden by this view and 1 stopped/).waitFor();
  const backup = JSON.parse((await downloadPrivateBackup(page)).buffer);
  assert.deepEqual(backup.errands.map(row => row.status), ['stopped', 'open']);
  assert.equal(backup.errands[0].draft, null);
  assert.equal(backup.errands[0].note, 'A synthetic return is pending.');
  assert.doesNotMatch(JSON.stringify(backup), /Synthetic paused refund|accidentally pasted draft/);
  await page.getByLabel('Show', { exact: true }).selectOption('all');
  const openReview = async () => {
    await discard.getByText('Delete this errand', { exact: true }).click();
    await discard.getByRole('button', { name: 'Review deletion' }).click();
  };
  await openReview();
  await discard.getByRole('button', { name: 'Keep errand' }).click();
  await discard.getByRole('button', { name: 'Resume tracking' }).waitFor();
  await openReview();
  await discard.getByRole('button', { name: 'Delete from this desk' }).click();
  await discard.waitFor({ state: 'detached' });
  await page.reload();
  await page.getByRole('article', { name: 'The active repair' }).waitFor();
  assert.deepEqual(JSON.parse((await downloadPrivateBackup(page)).buffer).errands.map(row => row.goal), ['The active repair']);
  const practice = await openDesk(t, { name: 'practice-excludes-delete', width: 390, householdMode: true });
  assert.equal(await practice.page.getByText('Delete this errand', { exact: true }).count(), 0);
  assert.equal((await practice.page.request.get(practice.origin + '/api/errands/demo-refund/delete-preview')).status(), 404);
  const stale = await page.request.delete(origin + '/api/errands/' + backup.errands[0].id, { data: { token: 'stale' } });
  assert.equal(stale.status(), 409);
});

test('the desk wordmark opens the product landing page by keyboard', { timeout: 60_000 }, async t => {
  const { page } = await openDesk(t, { name: 'product-home-wordmark', width: 320 });
  const landingPage = 'https://relay-desk-site.vercel.app/';
  await page.route(landingPage, route => route.fulfill({ contentType: 'text/html', body: '<h1>Product landing page</h1>' }));
  const wordmark = page.getByRole('banner').getByRole('link', { name: 'Relay Desk home', exact: true });
  await tabTo(page, wordmark);
  await page.keyboard.press('Enter');
  await page.waitForURL(landingPage);
  await page.getByRole('heading', { name: 'Product landing page' }).waitFor();
});

test('save a private refund by keyboard and find the original Friday check after reload', { timeout: 60_000 }, async t => {
  const { page, origin, clock } = await openDesk(t, { name: 'private-first-use', width: 1280 });
  const note = 'The shop said it would refund me. Can you help me check on Friday?';
  await tabTo(page, page.getByLabel('Your errand', { exact: true }));
  await page.keyboard.type(note);
  await tabTo(page, page.getByRole('button', { name: 'Review errand' }));
  await page.keyboard.press('Enter');
  const goal = page.getByLabel('What you want to happen');
  await goal.waitFor();
  assert.equal(await goal.evaluate(element => element === document.activeElement), true);
  assert.equal(await page.getByLabel('Your check date').inputValue(), '2026-11-27');
  await tabTo(page, page.getByRole('button', { name: 'Save errand' }));
  await page.keyboard.press('Enter');
  const card = page.getByRole('article', { name: 'Check for my refund' });
  await card.getByRole('heading', { name: 'Check for my refund' }).waitFor();
  clock.now = '2026-11-27T09:00:00+05:30';
  await page.reload();
  await card.getByText('Check today', { exact: true }).waitFor();
  await card.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  const source = card.locator('summary').filter({ hasText: 'From your note' });
  const preview = source.getByText(note, { exact: true });
  await preview.waitFor();
  await tabTo(page, source);
  await page.keyboard.press('Enter');
  await card.locator('[data-note]').waitFor();
  assert.equal(await card.locator('[data-note]').textContent(), note);
  await preview.waitFor({ state: 'hidden' });
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.equal(inspection.errands.length, 1);
  assert.equal(inspection.errands[0].status, 'open');
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('correct a plausible planner target before agreeing and granting its issuer read', { timeout: 60_000 }, async t => {
  const note = 'Ask Practice library whether member-126 is closed. Check on Friday.';
  const correctedGoal = 'Confirm that member-126 is closed';
  const issuer = 'library-practice';
  const plannerNotes = [];
  const planner = {
    mode: 'n8n',
    propose({ note: input }) {
      plannerNotes.push(input);
      if (input !== note) throw new Error('Synthetic planner outage');
      return { goal: 'Confirm that member-456 is closed', checkDate: '2026-11-26',
        practicePlan: { capability: 'receipt', issuer, subject: 'member-456', type: 'membership', status: 'closed' } };
    }
  };
  const { page, dataDir, origin } = await openDesk(t, {
    name: 'planner-target-review', width: 320, householdMode: true, warm: false, planner
  });
  const operator = openReceiptFixture({ dataDir, clock: () => new Date(monday) });
  try {
    for (const subject of ['member-456', 'member-126']) {
      operator.putReceipt({ issuer, subject, id: `closed-${subject}`, type: 'membership', status: 'closed', occurredAt: monday });
    }
  } finally {
    operator.close();
  }
  const issuerReads = async () => (await readLocal(page, origin, '/api/fixture/receipt')).reads;
  const input = page.getByLabel('Your errand', { exact: true });
  const review = page.getByRole('button', { name: 'Review errand' });
  await input.fill(note);
  await review.click();
  await page.getByText('Practice library (library-practice)', { exact: true }).waitFor();
  await page.getByText('member-456', { exact: true }).waitFor();
  await page.getByLabel('What you want to happen').fill(correctedGoal);
  await page.getByText(/^Goal changed\. The suggested source and reference will be cleared/).waitFor();
  await page.getByLabel('Your check date').fill('2026-11-27');
  await page.getByRole('button', { name: 'Save errand' }).click();

  const card = page.getByRole('article', { name: correctedGoal });
  await card.getByText('No check agreed', { exact: true }).waitFor();
  await page.reload();
  await card.getByText('No check agreed', { exact: true }).waitFor();
  assert.deepEqual((await readLocal(page, origin, '/api/inspect')).grants, []);
  await card.getByText('Set up a practice check', { exact: true }).click();
  const source = card.getByLabel('Issuer identifier');
  const reference = card.getByLabel('Record reference');
  assert.equal(await source.inputValue(), '');
  assert.equal(await reference.inputValue(), '');
  await source.fill(issuer);
  await reference.fill('member-126');
  await card.getByRole('button', { name: 'Save agreed check' }).click();
  await card.getByText('member-126', { exact: true }).waitFor();
  assert.deepEqual((await readLocal(page, origin, '/api/inspect')).grants, []);
  assert.deepEqual(await issuerReads(), []);
  await card.getByText('Permissions', { exact: true }).click();
  await card.getByRole('button', { name: 'Allow issuer receipt' }).click();
  const check = card.getByRole('button', { name: 'Check issuer receipt' });
  await check.waitFor();
  assert.deepEqual(await issuerReads(), []);
  await check.click();
  await card.getByText('closed-member-126', { exact: true }).waitFor();
  assert.deepEqual((await issuerReads()).map(({ issuer, subject }) => ({ issuer, subject })), [{ issuer, subject: 'member-126' }]);

  const secondNote = 'Can you check my return on Friday?';
  await input.fill(secondNote);
  await review.click();
  await page.getByText('No usable suggestion from n8n planner. This draft uses local rules.', { exact: true }).waitFor();
  assert.deepEqual(plannerNotes, [note, secondNote]);
});

test('choose a registered issuer proof or keep a custom check without reading any records', { timeout: 60_000 }, async t => {
  const { page, dataDir, origin } = await openDesk(t, { name: 'receipt-proof-choices', width: 320, householdMode: true, warm: false });
  const issuer = 'practice-centre';
  const operator = openReceiptFixture({ dataDir, clock: () => new Date(monday) });
  try {
    operator.putSource({ issuer, label: 'Practice community centre' });
    operator.putProofType({ issuer, type: 'key-return', status: 'received' });
    operator.putReceipt({ issuer, subject: 'other-person', type: 'unlisted', status: 'signed', id: 'another-receipt', occurredAt: monday });
  } finally {
    operator.close();
  }
  await page.reload();
  const goal = 'Confirm the community centre received my key';
  const card = await savePrivateErrand(page, { note: 'I returned a key. Can you check on Friday?', goal });
  await card.getByText('Set up a practice check', { exact: true }).click();
  const capability = card.getByLabel('What should Relay do?');
  await capability.selectOption('receipt');
  const source = card.getByLabel('Issuer identifier');
  const choices = card.getByLabel('Proof offered by this issuer');
  const type = card.getByLabel('Record type');
  const status = card.getByLabel('Required status');
  await source.fill(issuer);
  await card.getByLabel('Record reference').fill('key-17');
  assert.deepEqual(await choices.locator('option').allTextContents(), ['Choose a proof or enter your own', 'key-return · received']);
  assert.equal(await choices.inputValue(), '');
  await choices.focus();
  await choices.press('ArrowDown');
  assert.equal(await type.inputValue(), 'key-return');
  assert.equal(await status.inputValue(), 'received');
  await source.fill(' practice-centre ');
  await capability.selectOption('visit');
  await capability.selectOption('receipt');
  assert.equal(await choices.locator('option:checked').textContent(), 'key-return · received');
  await source.fill('library-practice');
  assert.equal(await type.inputValue(), '');
  assert.equal(await status.inputValue(), '');
  await choices.selectOption({ label: 'receipt · closed' });
  await choices.selectOption('');
  assert.equal(await status.inputValue(), '');
  await type.fill('custom-key');
  await status.fill('accepted');
  await source.fill(issuer);
  await capability.selectOption('refund');
  await capability.selectOption('receipt');
  assert.equal(await type.inputValue(), 'custom-key');
  assert.equal(await status.inputValue(), 'accepted');
  assert.equal(await choices.inputValue(), '');
  await choices.selectOption({ label: 'key-return · received' });
  await card.getByRole('button', { name: 'Save agreed check' }).click();
  await card.getByText('Required proof', { exact: true }).waitFor();
  const readRecord = async () => (await readLocal(page, origin, '/api/desk')).errands.find(row => row.goal === goal);
  const saved = await readRecord();
  assert.deepEqual(saved.receiptPlan, { issuer, subject: 'key-17', type: 'key-return', status: 'received', available: true });
  assert.deepEqual(saved.grants, {});

  await card.getByText('Edit receipt check', { exact: true }).click();
  assert.equal(await choices.locator('option:checked').textContent(), 'key-return · received');
  await source.fill('unavailable-office');
  assert.equal(await choices.isVisible(), false);
  assert.equal(await type.inputValue(), '');
  assert.equal(await status.inputValue(), '');
  await type.fill('dropoff');
  await status.fill('signed');
  await card.getByRole('button', { name: 'Save receipt check' }).click();
  await card.getByText('dropoff · signed', { exact: true }).waitFor();
  const pending = await readRecord();
  assert.equal(pending.issue, 'evidence-needed');
  assert.equal(pending.status, 'open');
  assert.equal(pending.receiptPlan.available, false);
  assert.deepEqual(pending.grants, {});
  assert.deepEqual((await readLocal(page, origin, '/api/fixture/receipt')).reads, []);
});

test('recognize two saved refund notes and show due errands by keyboard', { timeout: 60_000 }, async t => {
  const { page, clock, origin } = await openDesk(t, { name: 'private-return-refunds', width: 320 });
  const lampNote = 'Blue River promised to refund the lamp. I want to check on Friday.';
  const kettleNote = 'Red Vale promised to refund the kettle. I want to check on Saturday.';
  for (const [note, checkDate] of [[lampNote, '2026-11-27'], [kettleNote, '2026-11-28']]) {
    await page.getByLabel('Your errand', { exact: true }).fill(note);
    await page.getByRole('button', { name: 'Review errand' }).click();
    const reviewedGoal = page.getByLabel('What you want to happen');
    await reviewedGoal.waitFor();
    assert.equal(await reviewedGoal.inputValue(), 'Check for my refund');
    assert.equal(await page.getByLabel('Your check date').inputValue(), checkDate);
    await page.getByRole('button', { name: 'Save errand' }).click();
    await page.locator('.receipt-note-preview', { hasText: note }).waitFor();
  }

  clock.now = '2026-11-27T09:00:00+05:30';
  await page.reload();
  const refunds = page.getByRole('article', { name: 'Check for my refund' });
  const lamp = refunds.filter({ has: page.locator('.receipt-note-preview', { hasText: lampNote }) });
  const kettle = refunds.filter({ has: page.locator('.receipt-note-preview', { hasText: kettleNote }) });
  await lamp.getByText('Check today', { exact: true }).waitFor();
  await kettle.locator('.receipt-note-preview').waitFor();
  assert.equal(await lamp.getAttribute('aria-describedby'), await lamp.locator('.receipt-note-preview').getAttribute('id'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  const search = page.getByLabel('Find an errand');
  await search.fill('kettle');
  await lamp.waitFor({ state: 'hidden' });
  const due = page.getByRole('button', { name: 'Show due errands' });
  await page.keyboard.press('Shift+Tab');
  assert.equal(await due.evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Enter');
  await lamp.waitFor();
  await kettle.waitFor({ state: 'hidden' });
  assert.equal(await search.inputValue(), '');
  assert.equal(await page.getByLabel('Show', { exact: true }).inputValue(), 'due');
  const results = page.getByText('Showing 1 of 2 errands');
  assert.equal(await results.evaluate(message => message === document.activeElement), true);
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('find private errands at 320 pixels and update the due list without interrupting an edit', { timeout: 60_000 }, async t => {
  const { page, clock } = await openDesk(t, { name: 'private-due-list', width: 320 });
  const goal = 'Check the lamp refund';
  await savePrivateErrand(page, {
    note: 'Blue River said it would refund the lamp.', goal, checkDate: '2026-11-27'
  });
  const second = await savePrivateErrand(page, {
    note: 'Red Vale said it would refund the kettle.', goal: 'Check the kettle refund', checkDate: '2026-11-28'
  });
  const first = page.getByRole('article', { name: goal });
  await page.reload();
  await first.waitFor();
  assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1);
  await page.getByRole('heading', { name: 'Relay Desk', level: 1 }).waitFor();
  assert.equal(await page.locator('main > section').first().getAttribute('aria-labelledby'), 'errands-heading');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  const search = page.getByLabel('Find an errand');
  const filter = page.getByLabel('Show', { exact: true });
  await second.getByText('Mark resolved', { exact: true }).click();
  const backdate = second.getByLabel('Date of your report');
  await backdate.fill('2026-11-22');
  await filter.selectOption('due');
  await page.getByText('No errands match these filters.').waitFor();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  assert.equal(await search.evaluate(control => control === document.activeElement), true);
  await search.fill('RIVER lamp');
  await first.waitFor();
  await second.waitFor({ state: 'hidden' });
  await first.getByRole('button', { name: 'Edit errand' }).click();
  const edit = first.getByRole('textbox', { name: 'What you want to happen' });
  await edit.fill('Unsaved lamp check');

  const clockRead = page.waitForResponse(response => response.url().endsWith('/api/desk') && response.ok());
  clock.now = '2026-11-27T00:00:00+05:30';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await clockRead;
  await first.getByText('Check today', { exact: true }).waitFor();
  await first.getByText('Look for the posted credit for this return.').waitFor();
  await page.getByText('1 to check today', { exact: true }).waitFor();
  assert.equal(await edit.inputValue(), 'Unsaved lamp check');
  assert.equal(await edit.evaluate(control => control === document.activeElement), true);
  await first.getByRole('button', { name: 'Cancel edit' }).click();
  await first.getByText('Mark resolved', { exact: true }).click();
  assert.equal(await first.getByLabel('Date of your report').inputValue(), '2026-11-27');
  await filter.selectOption('due');
  await search.fill('');
  await first.waitFor();
  await second.waitFor({ state: 'hidden' });
  await filter.selectOption('all');
  await second.waitFor();
  assert.equal(await backdate.inputValue(), '2026-11-22');
});

test('schedule a private errand from the missing-date view and recover it on its check day', { timeout: 60_000 }, async t => {
  const { page, clock, origin } = await openDesk(t, { name: 'private-no-check-date', width: 320 });
  const goal = 'Check the kettle refund';
  const kettle = await savePrivateErrand(page, { note: 'Red Vale promised a kettle refund.', goal });
  const { id } = (await readLocal(page, origin, '/api/inspect')).errands[0];
  const missingDate = page.getByRole('button', { name: 'Show errands without dates' });
  const result = page.locator('#private-results');

  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.getByText('1 without a check date', { exact: true }).waitFor();
  await tabTo(page, missingDate);
  await page.keyboard.press('Enter');
  assert.equal(await page.getByLabel('Show', { exact: true }).inputValue(), 'unscheduled');
  assert.equal(await result.textContent(), 'Showing 1 of 1 errand');
  assert.equal(await result.evaluate(node => node === document.activeElement), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);

  await tabTo(page, kettle.getByRole('button', { name: 'Edit errand' }));
  await page.keyboard.press('Enter');
  await kettle.getByLabel('Your check date').fill('2026-11-27');
  await tabTo(page, kettle.getByRole('button', { name: 'Save changes' }));
  await page.keyboard.press('Enter');
  await page.getByText('No open errands without a check date.').waitFor();
  await kettle.waitFor({ state: 'hidden' });
  assert.equal(await result.textContent(), 'Showing 0 of 1 errand');
  assert.equal(await result.evaluate(node => node === document.activeElement), true);

  clock.now = '2026-11-27T09:00:00+05:30';
  await page.reload();
  await kettle.getByText('Check today', { exact: true }).waitFor();
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.deepEqual(inspection.errands.map(record => [record.id, record.status, record.checkDate]), [[id, 'open', '2026-11-27']]);
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('choose the desk time zone and keep three check dates in order after reload and restore', { timeout: 60_000 }, async t => {
  const { page, clock, origin } = await openDesk(t, { name: 'private-zones', width: 320, timezoneId: 'America/Los_Angeles' });
  clock.now = '2026-12-04T19:00:00.000Z';
  await page.reload();
  const zone = page.locator('#private-zone summary');
  await zone.getByText('America/Los Angeles').waitFor();
  const goals = ['Early return', 'Today’s pickup', 'Tomorrow’s visit'];
  const dates = ['2026-12-02', '2026-12-04', '2026-12-05'];
  for (const index of [1, 2, 0]) await savePrivateErrand(page, { note: goals[index], goal: goals[index], checkDate: dates[index] });
  await page.getByLabel('Show', { exact: true }).selectOption('due');
  assert.deepEqual(await page.locator('#errands article:visible h3').allTextContents(), goals.slice(0, 2));
  await page.getByRole('article', { name: goals[1] }).getByText('Check today', { exact: true }).waitFor();
  await zone.click();
  await page.getByLabel('Desk time zone').selectOption('Asia/Kolkata');
  await page.getByRole('button', { name: 'Save time zone' }).click();
  await page.getByRole('article', { name: goals[2] }).getByText('Check today', { exact: true }).waitFor();
  assert.deepEqual(await page.locator('#errands article:visible h3').allTextContents(), goals);
  await page.reload();
  await zone.getByText('Asia/Kolkata').waitFor();
  await page.getByLabel('Show', { exact: true }).selectOption('due');
  assert.deepEqual(await page.locator('#errands article:visible h3').allTextContents(), goals);
  const file = await downloadPrivateBackup(page);
  const destination = await openDesk(t, { name: 'private-zones-restored', width: 320 });
  destination.clock.now = clock.now;
  const restored = destination.page;
  await restored.reload();
  await restored.getByText('Restore from a backup', { exact: true }).click();
  await restored.getByLabel('Relay Desk backup').setInputFiles(file);
  await restored.getByRole('button', { name: 'Preview backup' }).click();
  await restored.getByRole('button', { name: 'Restore 3 errands' }).click();
  await restored.getByText('Restored 3 errands.', { exact: true }).waitFor();
  await restored.getByLabel('Show', { exact: true }).selectOption('due');
  assert.deepEqual(await restored.locator('#errands article:visible h3').allTextContents(), goals);
  assert.deepEqual((await readLocal(restored, destination.origin, '/api/desk')).errands.map(row => row.checkDate), dates);
  assert.equal((await readLocal(page, origin, '/api/desk')).timeZone, 'Asia/Kolkata');
});

test('refresh on return keeps a dirty draft and updates other cards from a second tab', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-tab-refresh', width: 320 });
  const lamp = await savePrivateErrand(page, { note: 'The lamp is being repaired.', goal: 'Lamp repair', checkDate: '2026-11-23' });
  const kettle = await savePrivateErrand(page, { note: 'Track my kettle return.', goal: 'Kettle return', checkDate: '2026-11-23' });
  const other = await page.context().newPage();
  await other.goto(origin);
  await lamp.getByRole('button', { name: 'Draft a follow-up' }).click();
  const draft = lamp.getByLabel('Local follow-up draft');
  await draft.fill('Keep these unsaved words.');
  for (const name of ['Lamp repair', 'Kettle return']) {
    const row = other.getByRole('article', { name });
    await row.getByRole('button', { name: 'Edit errand' }).click();
    await row.getByLabel('Your check date').fill('2026-11-27');
    await row.getByRole('button', { name: 'Save changes' }).click();
    await row.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  }
  await draft.focus();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await kettle.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  await page.getByText('A saved errand changed in another tab. Your open edit is still here.').waitFor();
  assert.equal(await draft.inputValue(), 'Keep these unsaved words.');
  assert.equal(await draft.evaluate(input => input === document.activeElement), true);
  await lamp.getByRole('button', { name: 'Save draft' }).click();
  await lamp.getByText('Draft saved on this computer.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Refresh saved errands' }).click();
  await lamp.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  assert.equal(await draft.inputValue(), 'Keep these unsaved words.');
});

test('find a reference saved in a private follow-up update after reload', { timeout: 60_000 }, async t => {
  const { page } = await openDesk(t, { name: 'private-update-search', width: 320 });
  const card = await savePrivateErrand(page, { note: 'Track the lamp deposit.', goal: 'Lamp deposit' });
  await savePrivateErrand(page, { note: 'Track the kettle deposit.', goal: 'Kettle deposit' });
  await card.getByText('Record what happened', { exact: true }).click();
  await card.getByLabel('New update').fill('The shop gave me RF-87201.');
  await card.getByRole('button', { name: 'Save update' }).click();
  await card.getByText('Update saved on this computer.').waitFor();
  await page.reload();
  await page.getByLabel('Find an errand').fill('lamp rf-87201');
  await card.getByText('Matched in an update · The shop gave me RF-87201.').waitFor();
  await page.getByRole('article', { name: 'Kettle deposit' }).waitFor({ state: 'hidden' });
  await page.getByLabel('Find an errand').fill('kettle');
  await card.waitFor({ state: 'hidden' });
  await page.getByRole('article', { name: 'Kettle deposit' }).waitFor();
});

test('record a pending check and move its date without resolving the errand', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-update-next-check', width: 320 });
  const goal = 'Check the lamp refund';
  const card = await savePrivateErrand(page, {
    note: 'Blue River promised to refund the lamp.', goal, checkDate: '2026-11-23'
  });
  const due = page.getByRole('button', { name: 'Show due errands' });
  await tabTo(page, due);
  await page.keyboard.press('Enter');
  const history = card.locator('details.updates');
  await history.getByText('Record what happened', { exact: true }).click();
  const update = 'I checked my bank account. The refund has not arrived.';
  await history.getByLabel('New update').fill(update);
  await history.getByLabel('Next check').fill('2026-11-27');
  await history.getByRole('button', { name: 'Save update' }).press('Enter');
  await card.waitFor({ state: 'hidden' });
  const result = page.getByText(/Update saved\. Next check Fri.*Showing 0 of 1 errand/);
  await result.waitFor();
  assert.equal(await result.evaluate(message => message === document.activeElement), true);
  await page.reload();
  await card.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  await history.getByText('Record what happened', { exact: true }).click();
  await history.getByText(update, { exact: true }).waitFor();
  await history.getByText(/Check date chosen with this update: Fri.*27 Nov.*2026/).waitFor();
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.equal(inspection.errands[0].status, 'open');
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('keep a private check draft when another tab changes the saved date', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-update-date-conflict', width: 640 });
  const card = await savePrivateErrand(page, {
    note: 'The library will reply about my hold.', goal: 'Check the library hold', checkDate: '2026-11-25'
  });
  const history = card.locator('details.updates');
  await history.getByText('Record what happened', { exact: true }).click();
  const text = history.getByLabel('New update');
  const date = history.getByLabel('Next check');
  await text.fill('The library is still looking.');
  await date.fill('2026-11-28');
  const { deskContext, errands: [record] } = await readLocal(page, origin, '/api/desk');
  const competing = await page.request.put(`${origin}/api/errands/${record.id}`, {
    headers: { 'X-Relay-Desk': deskContext },
    data: { goal: record.goal, checkDate: '2026-11-27', revision: record.revision }
  });
  assert.equal(competing.status(), 200);

  await history.getByRole('button', { name: 'Save update' }).click();
  const conflict = history.getByText('This errand changed in another tab. Review the saved date below, then save your update.');
  await conflict.waitFor();
  assert.equal(await conflict.evaluate(message => message === document.activeElement), true);
  await history.getByText(/Your saved date is Fri.*27 Nov.*2026/).waitFor();
  assert.equal(await text.inputValue(), 'The library is still looking.');
  assert.equal(await date.inputValue(), '2026-11-28');
  await history.getByText('No follow-up updates yet.', { exact: true }).waitFor();
  await history.getByRole('button', { name: 'Save update' }).click();
  await history.getByText(/Update saved\. Next check Sat.*28 Nov.*2026/).waitFor();
  await history.getByText('The library is still looking.', { exact: true }).waitFor();
  const saved = await readLocal(page, origin, '/api/desk');
  assert.equal(saved.errands[0].checkDate, '2026-11-28');
});

test('resolve an errand, download the full private desk and reopen the errand', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'private-resolution-and-export', width: 640 });
  const first = await savePrivateErrand(page, {
    note: 'The lamp is due back at the library.', goal: 'Return the lamp', checkDate: '2026-11-23'
  });
  const second = await savePrivateErrand(page, {
    note: 'I need to check the replacement key.', goal: 'Check the replacement key', checkDate: '2026-11-27'
  });
  const filter = page.getByLabel('Show', { exact: true });
  await filter.selectOption('due');
  await first.getByText('Mark resolved', { exact: true }).click();
  await first.getByLabel('What did you see? (optional)').fill('The librarian checked the lamp back in.');
  await first.getByRole('button', { name: 'Save resolution' }).click();
  await first.waitFor({ state: 'hidden' });
  await page.getByText('No errands match these filters.').waitFor();
  assert.equal(await page.locator('#private-results').evaluate(control => control === document.activeElement), true);

  await filter.selectOption('resolved');
  await first.getByText('Resolved by you', { exact: true }).waitFor();
  await second.waitFor({ state: 'hidden' });
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all 2 private errands' }).click();
  const download = await started;
  assert.equal(download.suggestedFilename(), 'relay-desk-private-2026-11-23.json');
  const snapshot = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(snapshot.version, 1);
  assert.deepEqual(snapshot.errands.map(errand => errand.goal), ['Return the lamp', 'Check the replacement key']);
  const [resolved] = snapshot.errands;
  assert.equal(resolved.status, 'resolved');
  assert.equal(resolved.resolutionHistory[0].source, 'user');
  assert.equal(resolved.resolutionHistory[0].text, 'The librarian checked the lamp back in.');

  await first.getByRole('button', { name: 'Reopen errand' }).click();
  await first.waitFor({ state: 'hidden' });
  await filter.selectOption('due');
  await first.getByText('Check today', { exact: true }).waitFor();
  await first.getByText('Resolution history', { exact: true }).click();
  await first.getByText(/You reopened this errand/).waitFor();
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('preview a downloaded backup and restore it into an empty private desk at 320 pixels', { timeout: 60_000 }, async t => {
  const { page: original } = await openDesk(t, { name: 'private-backup-source', width: 640 });
  const card = await savePrivateErrand(original, {
    note: 'The Blue River shop promised a refund.', goal: 'Check the Blue River refund', checkDate: '2026-11-27'
  });
  await card.getByText('Mark resolved', { exact: true }).click();
  await card.getByLabel('What did you see? (optional)').fill('I saw the refund in my account.');
  await card.getByRole('button', { name: 'Save resolution' }).click();
  await card.getByText('Resolved by you', { exact: true }).waitFor();
  const file = await downloadPrivateBackup(original);

  const { page, origin } = await openDesk(t, { name: 'private-backup-restore-320', width: 320 });
  await page.getByText('Restore from a backup', { exact: true }).click();
  const input = page.getByLabel('Relay Desk backup');
  const check = page.getByRole('button', { name: 'Preview backup' });
  await input.setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await check.click();
  await page.getByText('The restore file is missing a required field.').waitFor();
  await input.setInputFiles(file);
  await check.click();
  const preview = page.getByRole('heading', { name: 'Restore preview' });
  await preview.waitFor();
  assert.equal(await preview.evaluate(control => control === document.activeElement), true);
  assert.equal(await page.locator('#restore-add').textContent(), '1');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  assert.deepEqual((await readLocal(page, origin, '/api/desk')).errands, []);
  const apply = page.getByRole('button', { name: 'Restore 1 errand', exact: true });
  await tabTo(page, apply);
  await page.keyboard.press('Enter');
  const restored = page.getByText('Restored 1 errand.', { exact: true });
  await restored.waitFor();
  const newCard = page.getByRole('article', { name: 'Check the Blue River refund' });
  await newCard.getByText('Resolved by you', { exact: true }).waitFor();
  assert.equal(await restored.evaluate(control => control === document.activeElement), true);
  await newCard.getByText('Resolution history', { exact: true }).click();
  await newCard.getByText('I saw the refund in my account.', { exact: true }).waitFor();
  await input.setInputFiles(file);
  await check.click();
  await page.getByText('This backup has no errands to add.', { exact: true }).waitFor();
  assert.equal(await page.locator('#restore-existing').textContent(), '1');
  assert.equal(await apply.count(), 0);
  await page.reload();
  await newCard.getByText(/^Fri.*27 Nov.*2026$/).waitFor();
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.equal(inspection.errands.length, 1);
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('a delayed restore read keeps newer saved changes and keyboard focus on another edit', { timeout: 60_000 }, async t => {
  const { page: original } = await openDesk(t, { name: 'private-concurrent-restore-source', width: 640 });
  const goal = 'Find the refund for the lamp';
  await savePrivateErrand(original, { note: 'The lamp refund is still due.', goal });
  const file = await downloadPrivateBackup(original);

  const { page } = await openDesk(t, { name: 'private-concurrent-restore', width: 960 });
  const first = await savePrivateErrand(page, { note: 'The flat needs a replacement key.', goal: 'Ask for a key' });
  const second = await savePrivateErrand(page, { note: 'The library promised an answer.', goal: 'Check the library' });
  await page.getByText('Restore from a backup', { exact: true }).click();
  await page.getByLabel('Relay Desk backup').setInputFiles(file);
  await page.getByRole('button', { name: 'Preview backup' }).click();
  const apply = page.getByRole('button', { name: 'Restore 1 errand', exact: true });
  await apply.waitFor();

  let markCaptured, releaseResponse;
  const captured = new Promise(resolve => { markCaptured = resolve; });
  const release = new Promise(resolve => { releaseResponse = resolve; });
  await page.route('**/api/desk', async route => {
    const response = await route.fetch();
    markCaptured();
    await release;
    await route.fulfill({ response });
  }, { times: 1 });
  try {
    await apply.click();
    await captured;
    await first.getByRole('button', { name: 'Edit errand' }).click();
    await first.getByRole('textbox', { name: 'What you want to happen' }).fill('Collect the replacement key');
    await first.getByRole('button', { name: 'Save changes' }).click();
    const newer = page.getByRole('article', { name: 'Collect the replacement key' });
    await newer.waitFor();
    await second.getByRole('button', { name: 'Edit errand' }).click();
    const unsaved = second.getByRole('textbox', { name: 'What you want to happen' });
    await unsaved.fill('An unsaved change');
    releaseResponse();
    await page.getByRole('article', { name: goal }).waitFor();
    assert.equal(await newer.count(), 1);
    assert.equal(await first.count(), 0);
    assert.equal(await unsaved.inputValue(), 'An unsaved change');
    assert.equal(await unsaved.evaluate(control => control === document.activeElement), true);
  } finally {
    releaseResponse();
  }
});

test('review the revised bill at 320 pixels and retain focus and evidence after deferring', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'warm-bill-320', width: 320, householdMode: true });
  assert.equal(await page.getByRole('button', { name: /^Download .*private errands?/ }).count(), 0);
  assert.equal(await page.getByText('Restore from a backup', { exact: true }).isVisible(), false);
  await tabTo(page, page.getByRole('button', { name: 'Check your errands' }));
  await page.keyboard.press('Enter');
  await page.getByText('Errands checked.', { exact: true }).waitFor();
  const bill = page.getByRole('article', { name: 'Pay the electricity bill' });
  for (const amount of ['₹850', '₹1,180', '₹900']) await bill.getByText(amount, { exact: true }).waitFor();
  await bill.getByText(/Future bills keep the ₹900 limit/).waitFor();
  await bill.getByRole('button', { name: 'Pay ₹1,180 once' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await tabTo(page, bill.getByRole('button', { name: 'Leave unpaid' }));
  await page.keyboard.press('Enter');
  await bill.getByText('Left unpaid', { exact: true }).waitFor();
  const heading = bill.getByRole('heading', { name: 'Pay the electricity bill' });
  assert.equal(await heading.evaluate(element => element === document.activeElement), true);
  const { errands } = await readLocal(page, origin, '/api/inspect');
  const saved = errands.find(record => record.id === 'demo-bill');
  assert.equal(saved.capMinor, 90000);
  assert.equal(saved.deferred.revision, 2);
  assert.equal(saved.deferred.amountMinor, 118000);
  const { attempts, payments } = await readLocal(page, origin, '/api/fixture/bill');
  assert.deepEqual(attempts, []);
  assert.deepEqual(payments, []);
});

test('pay once and recover only the displayed bill while a calendar entry is pending', { timeout: 60_000 }, async t => {
  const { page, origin, dataDir } = await openDesk(t, { name: 'bill-only-payment', width: 390, householdMode: true });
  const fixtureClock = () => new Date(monday);
  const biller = openBillFixture({ dataDir, clock: fixtureClock });
  const visits = openVisitFixture({ dataDir, clock: fixtureClock });
  try {
    visits.failNextCalendarWrite();
    const householdCheck = page.getByRole('button', { name: 'Check your errands' });
    await householdCheck.click();
    await page.getByText('Errands checked.', { exact: true }).waitFor();
    const bill = page.getByRole('article', { name: 'Pay the electricity bill' });
    const pay = bill.getByRole('button', { name: 'Pay ₹1,180 once' });
    const [visitBefore, refundBefore] = await Promise.all([
      readLocal(page, origin, '/api/fixture/visit'), readLocal(page, origin, '/api/fixture/refund')
    ]);
    const [booking] = visitBefore.reservations;
    assert.ok(booking);
    assert.ok(!visitBefore.calendar.some(event => event.reservationId === booking.id));
    assert.ok(refundBefore.reads.length > 0);

    biller.publishRevision({ ...mondayBill, revision: 3 });
    await pay.click();
    await bill.getByText('The biller changed revision 2 to 3. Review the updated invoice.').waitFor();
    assert.deepEqual(biller.inspect().attempts, []);
    biller.failNextReply();
    await pay.click();
    await bill.getByText('Payment result uncertain', { exact: true }).waitFor();
    assert.equal(await pay.count(), 0);
    const first = biller.inspect();
    assert.equal(first.attempts.length, 1);
    assert.equal(first.attempts[0].status, 'reply-lost');
    assert.equal(first.payments.length, 1);
    const [{ paymentRef, key, invoiceId, revision, payee, amountMinor, currency }] = first.payments;
    assert.deepEqual({ invoiceId, revision, payee, amountMinor, currency }, {
      invoiceId: mondayBill.invoiceId, revision: 3, payee: mondayBill.payee, amountMinor: 118000, currency: 'INR'
    });

    await page.reload();
    await bill.getByRole('button', { name: 'Check original payment' }).click();
    await bill.getByText('Payment accepted', { exact: true }).waitFor();
    await bill.getByText(paymentRef, { exact: true }).waitFor();
    assert.ok(biller.inspect().reads.some(row => row.source === 'payment' && row.scope.key === key));
    const settlement = { paymentRef, invoiceId, revision, payee, amountMinor, currency, status: 'settled', settledAt: fixtureClock().toISOString() };
    const checkSettlement = bill.getByRole('button', { name: 'Check settlement' });
    biller.putSettlement({ ...settlement, amountMinor: amountMinor - 1 });
    const [mismatch] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/check-bill') && response.ok()),
      checkSettlement.click()
    ]);
    assert.equal((await mismatch.json()).status, 'accepted');
    await bill.getByText('Payment accepted', { exact: true }).waitFor();
    biller.putSettlement(settlement);
    await checkSettlement.click();
    await bill.getByText('Bill settled', { exact: true }).waitFor();
    assert.deepEqual(biller.inspect().attempts, first.attempts);
    assert.deepEqual(await readLocal(page, origin, '/api/fixture/visit'), visitBefore);
    assert.deepEqual(await readLocal(page, origin, '/api/fixture/refund'), refundBefore);

    await Promise.all([
      page.waitForResponse(response => response.url() === origin + '/api/checkpoint' && response.ok()),
      householdCheck.click()
    ]);
    assert.equal(visits.inspect().calendar.filter(row => row.reservationId === booking.id).length, 1);
  } finally {
    biller.close();
    visits.close();
  }
});

test('save the public deadline with an application and verify only its matching district receipt', { timeout: 60_000 }, async t => {
  const { page, origin, dataDir, clock } = await openDesk(t, {
    name: 'scholarship-followup-320', width: 320, householdMode: true, warm: false
  });
  const subject = 'nmmss-browser-204';
  await page.getByRole('link', { name: 'Source checks' }).click();
  await page.getByRole('button', { name: 'Compare notices' }).click();
  await page.getByText('Institute verification moved from 15 Nov 2026 to 30 Nov 2026.').waitFor();
  await page.getByText('District verification moved from 30 Nov 2026 to 15 Dec 2026.').waitFor();
  await page.getByText('30 Nov 2026 was the district deadline in the first notice and the institute deadline in the second.').waitFor();
  const source = page.getByRole('link', { name: 'Open Ministry notice from 31 Oct 2026' });
  const edition = page.getByRole('listitem').filter({ has: source });
  const instituteStage = edition.locator('.notice-stage').filter({
    has: page.getByRole('heading', { name: 'Institute verification (L1)', exact: true })
  });
  const districtStage = edition.locator('.notice-stage').filter({
    has: page.getByRole('heading', { name: 'District verification (L2)', exact: true })
  });
  const passage = await districtStage.locator('blockquote').textContent();
  const url = await source.getAttribute('href');
  assert.equal(await instituteStage.locator('blockquote').textContent(), 'Institute Nodal Officer (L1) Verification November 30, 2026');
  assert.equal(await instituteStage.locator('blockquote').getAttribute('cite'), url);
  assert.equal(passage, 'District Nodal Officer (L2) Verification December 15, 2026');
  assert.equal(url, 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330936&lang=1&reg=1');
  await page.getByLabel('Synthetic application reference').fill(subject);
  await page.getByLabel('Your next check', { exact: true }).fill('2026-12-11');
  await page.getByRole('button', { name: 'Save scholarship follow-up' }).click();
  const card = page.getByRole('article', { name: 'Check whether the district verified my scholarship application' });
  await card.getByText('Waiting for the district receipt', { exact: true }).waitFor();
  await card.getByText('No successful check yet. Allow a read of this record in Permissions.', { exact: true }).waitFor();
  const cardId = await card.getAttribute('id');

  await page.reload();
  await card.getByText(/11 Dec.*2026/).waitFor();
  await card.getByText(subject, { exact: true }).waitFor();
  assert.equal(await card.getAttribute('id'), cardId);
  await card.locator('summary').filter({ hasText: 'Ministry notice on your follow-up' }).click();
  await card.getByText(/Published 31 Oct 2026 · Archived replay/).waitFor();
  assert.equal(await card.locator('blockquote').innerText(), passage);
  assert.equal(await card.getByRole('link', { name: 'Open Ministry notice' }).getAttribute('href'), url);

  const operator = openReceiptFixture({ dataDir, clock: () => new Date(monday) });
  const districtRecord = { issuer: 'district-practice', type: 'district-verification', status: 'verified',
    occurredAt: new Date(monday).toISOString() };
  async function check() {
    await Promise.all([
      page.waitForResponse(response => response.url() === origin + '/api/checkpoint' && response.ok()),
      page.getByRole('button', { name: 'Check your errands' }).click()
    ]);
    await page.getByText('Errands checked.', { exact: true }).waitFor();
  }
  try {
    operator.putReceipt({ ...districtRecord, subject: 'nmmss-other-999', id: 'district-other' });
    await check();
    assert.deepEqual(operator.inspect().reads, []);
    const receiptCheck = card.getByRole('button', { name: 'Check district receipt', exact: true });
    assert.equal(await receiptCheck.count(), 0);
    await card.locator('summary').filter({ hasText: 'Permissions' }).click();
    await card.getByText(`Read receipt records for ${subject} from district-practice.`).waitFor();
    await card.getByRole('button', { name: 'Decline issuer receipt' }).click();
    await card.getByText('You declined access. Receipt checks are paused.', { exact: true }).waitFor();
    assert.deepEqual(operator.inspect().reads, []);
    clock.now = '2026-11-23T09:02:00+05:30';
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/household-access') && response.ok()),
      card.getByRole('button', { name: 'Allow issuer receipt' }).click()
    ]);
    await card.getByText('Ready to check this record.', { exact: true }).waitFor();
    const receiptRequests = [];
    const receiptPath = new URL(`/api/errands/${cardId.replace('errand-', '')}/check-receipt`, origin).href;
    page.on('request', sent => {
      if (sent.url() === receiptPath) receiptRequests.push(sent.postDataJSON());
    });
    await page.route(receiptPath, async route => {
      assert.equal((await route.fetch()).status(), 200);
      await route.abort();
    }, { times: 1 });
    await receiptCheck.press('Enter');
    await card.getByText('The desk could not be reached. Check that Relay Desk is running and try again.', { exact: true }).waitFor();
    assert.equal(await receiptCheck.evaluate(button => button === document.activeElement), true);
    const retry = () => Promise.all([
      page.waitForResponse(response => response.url() === receiptPath && response.ok()),
      receiptCheck.press('Enter')
    ]);
    await retry();
    await page.waitForFunction(id => document.activeElement.closest('article')?.id === id &&
      document.activeElement.tagName === 'H3', cardId);
    await card.getByText('Waiting for the district receipt', { exact: true }).waitFor();
    await card.getByText('The district record was checked. No single matching verification was found.', { exact: true }).waitFor();
    assert.equal(receiptRequests.length, 2);
    assert.deepEqual(receiptRequests[0], receiptRequests[1]);
    const scope = { issuer: districtRecord.issuer, subject, checkedAt: new Date(clock.now).toISOString() };
    assert.deepEqual(operator.inspect().reads, [scope]);
    operator.setAvailable(districtRecord.issuer, false);
    clock.now = '2026-11-23T09:05:00+05:30';
    await retry();
    await card.getByText('The issuer could not be reached on the last attempt. You can retry.', { exact: true }).waitFor();
    assert.match(await card.getByText('Last successful check', { exact: true }).locator('+ dd').textContent(), /9:02/u);
    const offline = { ...scope, checkedAt: new Date(clock.now).toISOString(), status: 'unavailable' };
    assert.deepEqual(operator.inspect().reads, [scope, offline, offline]);
    operator.setAvailable(districtRecord.issuer, true);
    operator.putReceipt({ ...districtRecord, subject, id: 'district-browser-match' });
    await retry();
    await card.getByText('District verification complete', { exact: true }).waitFor();
    assert.notEqual(receiptRequests[0].checkpointId, receiptRequests.at(-1).checkpointId);
    await card.getByText('Originally planned check', { exact: true }).waitFor();
    await card.getByText('district-browser-match', { exact: true }).waitFor();
    assert.equal(await card.getAttribute('id'), cardId);
    const { errands } = await readLocal(page, origin, '/api/inspect');
    const saved = errands.find(record => `errand-${record.id}` === cardId);
    assert.equal(saved.receiptProof.id, 'district-browser-match');
    assert.equal(saved.publicNotice.quote, passage);
    assert.equal(saved.publicNotice.url, url);
    assert.deepEqual(operator.inspect().reads, [scope, offline, offline, { ...scope, checkedAt: offline.checkedAt }]);
  } finally {
    operator.close();
  }
});

test('the practice desk explains both sponsor outages after reload and retains the appropriate evidence', { timeout: 60_000 }, async t => {
  const original = createPublicNoticeReader({ apiKey: '', clock: () => new Date(monday) });
  let outage = false;
  let equipmentReads = 0;
  const notices = {
    ...original, mode: 'olostep',
    async check(sourceId) {
      if (outage && sourceId === original.sources[1].id) throw Object.assign(new Error('Synthetic timeout'), { status: 504 });
      return { ...await original.check(sourceId), mode: 'olostep' };
    }
  };
  const siteReadiness = {
    mode: 'live',
    async check() {
      equipmentReads++;
      return outage
        ? { source: 'Cyberwave', mode: 'live', status: 'unavailable', detail: 'Connection check unavailable.',
          checkedAt: '2026-11-23T03:33:00.000Z', observedAt: null }
        : { source: 'Cyberwave', mode: 'live', status: 'needs-attention', detail: 'The practice twin reported a disconnect.',
          checkedAt: '2026-11-23T03:30:00.000Z', observedAt: '2026-11-23T03:28:00.000Z' };
    }
  };
  const { page, origin, clock } = await openDesk(t, {
    name: 'sponsor-outage-320', width: 320, householdMode: true, warm: false, notices, siteReadiness
  });
  const visit = await readLocal(page, origin, '/api/fixture/visit');
  await page.getByRole('link', { name: 'Source checks' }).click();
  const compare = page.getByRole('button', { name: 'Compare notices' });
  const check = page.getByRole('button', { name: 'Check equipment connection' });
  const save = page.getByRole('button', { name: 'Save scholarship follow-up' });
  await compare.click();
  await save.waitFor();
  await page.getByLabel('Synthetic application reference').fill('nmmss-outage-17');
  await page.getByLabel('Your next check', { exact: true }).fill('2026-12-11');
  await save.click();
  const card = page.getByRole('article', { name: 'Check whether the district verified my scholarship application' });
  await card.getByText('Waiting for the district receipt').waitFor();
  await check.click();
  await page.getByText('The practice twin reported a disconnect.', { exact: true }).waitFor();
  outage = true;
  clock.now = '2026-11-23T09:03:00+05:30';
  await compare.click();
  await page.getByText('Latest notice check unavailable.', { exact: true }).waitFor();
  await check.click();
  await page.getByText('Connection check unavailable.', { exact: true }).waitFor();

  await page.reload();
  await page.getByText('Latest notice check unavailable.', { exact: true }).waitFor();
  await page.getByText('Saved check. Connection check unavailable.', { exact: true }).waitFor();
  assert.equal(await save.count(), 0);
  const historical = page.getByText('Last confirmed district deadline · 15 Dec 2026', { exact: true });
  await historical.click();
  const noticeHistory = page.locator('.notice-history');
  await noticeHistory.getByText(/Checked.*9:00/iu).waitFor();
  await noticeHistory.getByText('District Nodal Officer (L2) Verification December 15, 2026', { exact: true }).waitFor();
  assert.equal(equipmentReads, 2);
  const equipment = page.locator('#site-facts');
  assert.match(await equipment.innerText(), /Latest check[\s\S]*9:03[\s\S]*Last successful read[\s\S]*9:00[\s\S]*Last reported connection change[\s\S]*8:58/iu);
  await card.getByText('Ministry notice on your follow-up', { exact: true }).click();
  await card.getByText('District Nodal Officer (L2) Verification December 15, 2026', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  assert.deepEqual(await readLocal(page, origin, '/api/fixture/visit'), visit);
});

test('a slow or unavailable earlier notice does not block the newer deadline or its follow-up', { timeout: 60_000 }, async t => {
  const original = createPublicNoticeReader({ apiKey: '', clock: () => new Date(monday) });
  const [earlier, newer] = original.sources;
  const firstEarlier = Promise.withResolvers();
  const checks = [];
  const notices = {
    ...original, mode: 'olostep',
    async check(sourceId) {
      checks.push(sourceId);
      if (sourceId === earlier.id && checks.filter(id => id === earlier.id).length === 1) {
        await firstEarlier.promise;
        throw Object.assign(new Error('Synthetic timeout'), { status: 504 });
      }
      return { ...await original.check(sourceId), mode: 'olostep' };
    }
  };
  t.after(() => firstEarlier.resolve());
  const { page, origin } = await openDesk(t, { name: 'ministry-partial-result-320', width: 320, householdMode: true, warm: false, notices });
  await page.getByRole('link', { name: 'Source checks' }).click();
  const compare = page.getByRole('button', { name: 'Compare notices' });
  await page.locator('#compare-notices:not(:disabled)').waitFor();
  await compare.press('Enter');
  await page.getByText('Checking the Ministry notice from 1 Oct 2026…', { exact: true }).waitFor();
  await page.getByText('The newer edition gives 15 Dec 2026 for district verification.', { exact: true }).waitFor();
  const save = page.getByRole('button', { name: 'Save scholarship follow-up' });
  assert.equal(await save.isEnabled(), true);
  assert.equal(await compare.evaluate(control => control === document.activeElement), true);
  const reference = page.getByLabel('Synthetic application reference');
  await page.getByRole('link', { name: 'Set up a practice follow-up' }).press('Enter');
  assert.equal(await reference.evaluate(control => control === document.activeElement), true);
  await reference.fill('nmmss-partial-20');
  await page.getByLabel('Your next check', { exact: true }).fill('2026-12-11');
  firstEarlier.resolve();
  const retry = page.getByRole('button', { name: 'Retry this edition from 1 Oct 2026' });
  await retry.waitFor();
  assert.equal(await save.isEnabled(), true);
  assert.equal(await reference.inputValue(), 'nmmss-partial-20');
  await save.press('Enter');
  const card = page.getByRole('article', { name: 'Check whether the district verified my scholarship application' });
  await card.getByText('Waiting for the district receipt', { exact: true }).waitFor();
  assert.deepEqual((await readLocal(page, origin, '/api/fixture/receipt')).reads, []);
  await retry.press('Enter');
  await page.getByText('District verification moved from 30 Nov 2026 to 15 Dec 2026.', { exact: true }).waitFor();
  assert.equal(checks.filter(id => id === earlier.id).length, 2);
  assert.equal(checks.filter(id => id === newer.id).length, 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
});

test('source setup and stale scholarship evidence can recover without losing a drafted follow-up', { timeout: 60_000 }, async t => {
  const original = createPublicNoticeReader({ apiKey: '', clock: () => new Date(monday) });
  const [earlier, newer] = original.sources;
  let unavailable = false;
  const notices = {
    ...original, mode: 'olostep',
    async check(sourceId) {
      if (unavailable && sourceId === newer.id) throw Object.assign(new Error('Synthetic timeout'), { status: 504 });
      return { ...await original.check(sourceId), mode: 'olostep' };
    }
  };
  const { page, origin } = await openDesk(t, { name: 'ministry-stale-followup', width: 900, householdMode: true, warm: false, notices });
  // The first document may still be initializing when reload begins. Keep the source offline until recovery.
  const sourceUrl = origin + '/api/practice/sources';
  await page.route(sourceUrl, route => route.abort());
  await page.reload();
  const setup = page.getByRole('button', { name: 'Load source checks again', disabled: false });
  const loadError = page.getByText('The desk could not be reached. Check that Relay Desk is running and try again.', { exact: true });
  await loadError.waitFor();
  await Promise.all([
    page.waitForEvent('requestfailed', request => request.url() === sourceUrl),
    setup.press('Enter')
  ]);
  await loadError.waitFor();
  await setup.waitFor();
  await page.unroute(sourceUrl);
  await setup.press('Enter');
  const compare = page.getByRole('button', { name: 'Compare notices' });
  await page.waitForFunction(() => document.activeElement.id === 'compare-notices');
  await compare.press('Enter');
  await page.getByText('Both releases checked.', { exact: true }).waitFor();
  const reference = page.getByLabel('Synthetic application reference');
  const date = page.getByLabel('Your next check', { exact: true });
  await reference.fill('nmmss-stale-24');
  await date.fill('2026-12-12');

  const { deskContext } = await readLocal(page, origin, '/api/desk');
  unavailable = true;
  const otherTab = await page.request.post(`${origin}/api/practice/public-notice`, {
    data: { sourceId: newer.id, mode: 'olostep' }, headers: { 'X-Relay-Desk': deskContext }
  });
  assert.equal(otherTab.status(), 504);
  const save = page.getByRole('button', { name: 'Save scholarship follow-up' });
  await save.press('Enter');
  await page.getByText('The saved notice changed. Your entries are still here. Retry the newer edition to review it.', { exact: true }).waitFor();
  assert.equal(await reference.inputValue(), 'nmmss-stale-24');
  assert.equal(await date.inputValue(), '2026-12-12');
  assert.equal(await save.isDisabled(), true);
  assert.equal((await readLocal(page, origin, '/api/inspect')).errands.some(record => record.publicNotice), false);
  unavailable = false;
  await page.getByRole('button', { name: 'Retry this edition from 31 Oct 2026' }).press('Enter');
  await page.getByText('Both releases checked.', { exact: true }).waitFor();
  assert.equal(await reference.inputValue(), 'nmmss-stale-24');
  assert.equal(await date.inputValue(), '2026-12-12');
  await save.press('Enter');
  await page.getByText('Waiting for the district receipt', { exact: true }).waitFor();
  const { errands } = await readLocal(page, origin, '/api/inspect');
  const [followup] = errands.filter(record => record.publicNotice);
  assert.equal(followup.publicNotice.sourceId, newer.id);
  assert.equal(followup.checkDate, '2026-12-12');
  assert.equal(errands.some(record => record.publicNotice?.sourceId === earlier.id), false);
});

test('an old source view asks for a reload before a notice can be checked in another mode', { timeout: 60_000 }, async t => {
  const { page } = await openDesk(t, { name: 'ministry-mode-change', width: 390, householdMode: true, warm: false });
  const compare = page.getByRole('button', { name: 'Compare notices' });
  await compare.click();
  await page.getByText('Both releases checked.', { exact: true }).waitFor();
  const reference = page.getByLabel('Synthetic application reference');
  await reference.fill('nmmss-mode-17');
  const message = 'The public notice mode changed. Reload the desk before checking the notices.';
  const requests = [];
  await page.route('**/api/practice/public-notice', async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status: 409, json: { code: 'notice-mode-changed', error: message } });
  });
  const recheck = page.getByRole('button', { name: 'Recheck this edition from 31 Oct 2026' });
  await recheck.press('Enter');
  await page.getByText(message, { exact: true }).waitFor();
  assert.deepEqual(requests, [{ sourceId: 'pib-2330936', mode: 'replay' }]);
  assert.equal(await reference.inputValue(), 'nmmss-mode-17');
  assert.equal(await recheck.isDisabled(), true);
  assert.equal(await compare.isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Save scholarship follow-up' }).isDisabled(), true);
});

test('confirm a practice company for follow-up without overwriting an unsaved note', { timeout: 60_000 }, async t => {
  const { page, origin } = await openDesk(t, { name: 'company-followup-320', width: 320, householdMode: true, warm: false });
  const before = await readLocal(page, origin, '/api/inspect');
  const bill = await readLocal(page, origin, '/api/fixture/bill');
  const note = page.getByLabel('Your errand', { exact: true });
  await note.fill('I am still working on this practice errand.');
  const panel = page.getByRole('region', { name: 'Find the company on a bill' });
  await panel.getByText('Offline replay of Crustdata company records', { exact: false }).waitFor();
  const examples = panel.getByLabel('Practice bill example');
  const search = panel.getByRole('button', { name: 'Look up company' });
  await examples.selectOption('tata-play');
  const posted = page.waitForRequest(request => request.url().endsWith('/api/practice/company-lookup') && request.method() === 'POST');
  await search.press('Enter');
  assert.deepEqual((await posted).postDataJSON(), { optionId: 'tata-play' });
  await panel.getByRole('radio', { name: 'Tata Play Ltd', exact: true }).waitFor();
  await panel.getByRole('radio', { name: 'Tata Sky Ltd', exact: true }).check();
  const confirm = panel.getByRole('button', { name: 'Confirm follow-up lead' });
  await confirm.press('Enter');
  const lead = panel.getByRole('region', { name: 'Follow-up lead' });
  await lead.getByText('Tata Sky Ltd', { exact: true }).waitFor();
  assert.equal(await lead.getByRole('link', { name: 'tataplay.com', exact: true }).getAttribute('href'), 'https://www.tataplay.com/');
  assert.equal(await lead.getByRole('heading').evaluate(element => element === document.activeElement), true);

  const next = lead.getByRole('button', { name: 'Start practice follow-up' });
  await next.press('Enter');
  await lead.getByText('Finish or clear your current errand before starting this one.', { exact: true }).waitFor();
  assert.equal(await note.inputValue(), 'I am still working on this practice errand.');
  await note.fill('');
  await next.press('Enter');
  const suggested = await note.inputValue();
  assert.match(suggested, /Tata Sky Ltd.*tataplay\.com/u);
  assert.equal(await note.evaluate(element => element === document.activeElement), true);
  assert.deepEqual(await readLocal(page, origin, '/api/inspect'), before);

  await page.getByRole('button', { name: 'Review errand' }).click();
  const goal = page.getByLabel('What you want to happen');
  await goal.fill('Find someone to ask about the practice bill');
  await page.getByRole('button', { name: 'Save errand' }).click();
  await page.getByRole('article', { name: 'Find someone to ask about the practice bill' }).waitFor();
  const after = await readLocal(page, origin, '/api/inspect');
  assert.equal(after.errands.find(record => record.note === suggested)?.status, 'open');
  assert.deepEqual(after.grants, before.grants);
  assert.deepEqual(after.actions, before.actions);
  assert.deepEqual(await readLocal(page, origin, '/api/fixture/bill'), bill);

  await examples.selectOption('airtel');
  assert.equal(await lead.count(), 0);
  await page.route('**/api/practice/company-lookup', route => route.fulfill({
    json: { mode: 'replay', optionId: 'airtel', status: 'no-match', candidates: [] }
  }), { times: 1 });
  await search.click();
  await panel.getByText('No company matched the registered domain.', { exact: false }).waitFor();
  await page.route('**/api/practice/company-lookup', route => route.fulfill({
    json: { mode: 'replay', optionId: 'airtel', status: 'unavailable', candidates: [] }
  }), { times: 1 });
  await search.click();
  await panel.getByText('The company lookup is unavailable. Try again.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
});

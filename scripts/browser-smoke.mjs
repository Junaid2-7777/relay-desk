import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createDeskServer } from '../src/server.mjs';

const output = fileURLToPath(new URL('../.relay/verification/', import.meta.url));
const monday = '2026-11-23T09:00:00+05:30';
let browser;
before(async () => {
  await mkdir(output, { recursive: true });
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function openDesk(t, { name, width, householdMode = false }) {
  const dataDir = await mkdtemp(join(tmpdir(), 'relay-browser-'));
  const clock = { now: monday };
  const server = createDeskServer({ dataDir, clock: () => new Date(clock.now), householdMode, reset: householdMode, warm: true });
  t.after(async () => {
    if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await rm(dataDir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  t.after(async () => {
    try {
      await context.tracing.stop({ path: join(output, `${name}.zip`) });
    } finally {
      await context.close();
    }
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(origin);
  return { page, origin, clock };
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

test('save a private refund by keyboard and find the original Friday check after reload', async t => {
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
  await card.getByText(/Fri.*27 Nov.*2026/).waitFor();
  const source = card.locator('summary').filter({ hasText: 'From your note' });
  if (!(await card.getByText(note, { exact: true }).isVisible())) {
    await tabTo(page, source);
    await page.keyboard.press('Enter');
  }
  await card.getByText(note, { exact: true }).waitFor();
  const inspection = await readLocal(page, origin, '/api/inspect');
  assert.equal(inspection.errands.length, 1);
  assert.equal(inspection.errands[0].status, 'open');
  assert.deepEqual(inspection.grants, []);
  assert.deepEqual(inspection.effects, []);
});

test('review the revised bill at 320 pixels and retain focus and evidence after deferring', async t => {
  const { page, origin } = await openDesk(t, { name: 'warm-bill-320', width: 320, householdMode: true });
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

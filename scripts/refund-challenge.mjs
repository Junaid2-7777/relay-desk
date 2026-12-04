import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createDeskServer } from '../src/server.mjs';
import { isReceiptIdentifier } from '../src/receipt-fixture.mjs';

const [reference = 'lamp-return-319', input = '68239', ...extra] = process.argv.slice(2);
const amountMinor = Number(input);
if (extra.length || !isReceiptIdentifier(reference) || reference === 'return-demo-1249' ||
    !/^[1-9]\d*$/u.test(input) || !Number.isSafeInteger(amountMinor)) {
  throw new Error('Use a fresh practice return reference and a positive amount in whole paise.');
}
const cwd = fileURLToPath(new URL('../', import.meta.url));
const dataDir = await mkdtemp(join(tmpdir(), 'relay-refund-challenge-'));
let now = new Date('2026-11-23T09:00:00+05:30');
const server = createDeskServer({ dataDir, householdMode: true, reset: true, warm: false, clock: () => now });
let browser;

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 820 }, locale: 'en-IN' });
  page.setDefaultTimeout(8000);
  await page.goto(origin);
  const title = 'Check the refund for ' + reference;
  await page.getByLabel('Your errand', { exact: true }).fill('The shop promised a refund for ' + reference + '. Check on Friday.');
  await page.getByRole('button', { name: 'Review errand' }).click();
  await page.getByLabel('What you want to happen').fill(title);
  await page.getByRole('button', { name: 'Save errand' }).click();
  const card = page.getByRole('article', { name: title, exact: true });
  await card.getByText('Set up a practice check', { exact: true }).click();
  await card.getByLabel('What should Relay do?').selectOption('refund');
  await card.getByLabel('Practice return reference').fill(reference);
  await card.getByLabel('Expected amount (INR)').fill((BigInt(input) / 100n) + '.' + input.padStart(2, '0').slice(-2));
  await card.getByRole('button', { name: 'Save agreed check' }).click();
  const check = card.getByRole('button', { name: 'Check refund sources', exact: true });
  await check.waitFor();
  const checkpoints = [];
  const native = async kind => {
    const response = await page.request.get(origin + '/api/fixture/' + kind);
    assert.equal(response.status(), 200);
    return response.json();
  };
  async function read(label, expectedReads, outcome) {
    now = new Date(+now + 60_000);
    const before = (await native('refund')).reads.length;
    const responseEvent = page.waitForResponse(res => res.url().endsWith('/check-refund') && res.request().method() === 'POST');
    await check.click();
    const response = await responseEvent;
    assert.equal(response.status(), 200);
    const record = await response.json();
    assert.equal(record.status, outcome);
    const reads = (await native('refund')).reads.slice(before);
    assert.equal(reads.length, expectedReads);
    assert.ok(reads.every(row => row.source === 'credits' && row.scope.reference === reference &&
      row.scope.account === record.refund.account));
    await card.getByText(outcome === 'verified' ? 'Refund verified' : 'Waiting for credit', { exact: true }).waitFor();
    checkpoints.push({ label, status: record.status, ledgerReads: reads.length, receipt: record.evidence[0]?.reference ?? null });
    return record;
  }
  async function access(choice, label) {
    const button = card.getByRole('button', { name: label + ' incoming credits access', exact: true });
    if (!await button.isVisible()) await card.getByText('Refund evidence and access', { exact: true }).click();
    const responseEvent = page.waitForResponse(res => res.url().endsWith('/refund-access') && res.request().method() === 'POST');
    await button.click();
    const response = await responseEvent;
    assert.equal(response.status(), 200);
    assert.equal((await response.json()).refundAccess.credits.status, choice);
  }
  function post(label, subject) {
    const result = execFileSync(process.execPath, ['scripts/demo-evidence.mjs', 'refund-credit', label, subject, input], {
      cwd, env: { ...process.env, RELAY_DATA_DIR: dataDir, RELAY_CLOCK: now.toISOString() }, encoding: 'utf8'
    });
    return JSON.parse(result);
  }

  await read('Before consent', 0, 'open');
  await access('allowed', 'Allow');
  post('same-amount', reference === 'other-return' ? 'second-return' : 'other-return');
  const open = await read('Same amount, different return', 1, 'open');
  await card.getByText('No unique matching posted credit at the last check.', { exact: true }).waitFor();
  await access('withdrawn', 'Withdraw');
  const exact = post('exact-credit', reference);
  const paused = await read('Access withdrawn, exact credit present', 0, 'open');
  assert.equal(paused.checks.credits.checkedAt, open.checks.credits.checkedAt);
  await card.getByText('Paused until you allow a ledger read.', { exact: true }).waitFor();
  await access('allowed', 'Allow');
  const verified = await read('Access restored, same ledger', 1, 'verified');
  assert.equal(verified.evidence[0].reference, exact.id);
  await card.locator('[data-facts]').getByText('Posted credit ' + exact.id, { exact: true }).waitFor();
  const outboxAttempts = (await native('outbox')).attempts.length;
  assert.equal(outboxAttempts, 0);
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
  console.log(JSON.stringify({ revision, mode: 'scripted local practice', reference, amountMinor, checkpoints, outboxAttempts }, null, 2));
} finally {
  await browser?.close();
  if (server.listening) {
    const stopped = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await stopped;
  }
  await rm(dataDir, { recursive: true, force: true });
}

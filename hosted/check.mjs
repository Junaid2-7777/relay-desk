import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';

const media = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/demo.css', ['demo.css', 'text/css; charset=utf-8']],
  ['/demo.mjs', ['demo.mjs', 'text/javascript; charset=utf-8']],
  ['/demo.json', ['demo.json', 'application/json; charset=utf-8']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']],
  ['/wordmark-reversed.svg', ['wordmark-reversed.svg', 'image/svg+xml']]
]);

let url = process.argv[2];
let server;
if (!url) {
  const config = JSON.parse(await readFile(new URL('./dist/vercel.json', import.meta.url), 'utf8'));
  const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]));
  const files = new Map();
  for (const [pathname, [file, type]] of media) {
    files.set(pathname, [await readFile(new URL(`./dist/${file}`, import.meta.url)), type]);
  }
  server = createServer((request, response) => {
    const asset = files.get(request.url);
    if (!asset || request.method !== 'GET') {
      response.writeHead(404, headers).end();
      return;
    }
    response.writeHead(200, { ...headers, 'Content-Type': asset[1] }).end(asset[0]);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${server.address().port}/`;
}

const origin = new URL(url).origin;
const browser = await chromium.launch();

async function visible(locator) {
  await locator.waitFor({ state: 'visible' });
}

const definition = (section, term) => section.locator('dt').filter({ hasText: new RegExp(`^${term}$`) }).locator('..').locator('dd');

async function fact(section, term, value) {
  assert.equal(await definition(section, term).textContent(), String(value));
}

async function advance(section, name, heading) {
  const button = section.getByRole('button', { name, exact: true });
  await button.focus();
  await button.press('Enter');
  const state = section.getByText(heading, { exact: true });
  await visible(state);
  assert.equal(await state.evaluate(node => node === document.activeElement), true);
}

async function visit(width) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, locale: 'en-IN' });
  const page = await context.newPage();
  page.setDefaultTimeout(6_000);
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.failure()?.errorText));
  page.on('request', request => requests.push([new URL(request.url()).origin, request.method()]));
  const response = await page.goto(url);
  assert.equal(response.status(), 200);
  await visible(page.getByRole('heading', { name: 'Your morning brief' }));
  await visible(page.getByRole('button', { name: 'Check a same-amount credit' }));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  return { context, page, errors, requests };
}

try {
  const sample = await visit(320);
  const { page } = sample;
  const refund = page.locator('#refund');
  const bill = page.locator('#bill');
  const scholarship = page.locator('#scholarship');
  await fact(refund, 'Planned check', '27 Nov 2026');
  await advance(refund, 'Check a same-amount credit', 'Still waiting for this return');
  await fact(refund, 'Other return', 'another-practice-return');
  await advance(refund, 'Check the next credit', 'Refund verified');
  await fact(refund, 'Posted credit', 'demo-posted-refund');

  await advance(bill, 'Leave unpaid', 'Left unpaid');
  await fact(bill, 'Payment attempts', '0');
  await advance(bill, 'Review the invoice again', 'Needs your review');
  await fact(bill, 'Standing limit', '₹900');
  await advance(bill, 'Approve ₹1,180 once', 'One payment approved');
  await advance(bill, 'Check practice payment', 'Accepted · waiting for settlement');
  const accepted = await definition(bill, 'Payment reference').textContent();
  await advance(bill, 'Read matching settlement', 'Bill settled');
  await fact(bill, 'Payment reference', accepted);
  await fact(bill, 'Standing limit', '₹900');

  await advance(scholarship, 'Compare archived notices', 'District deadline revised');
  await visible(scholarship.getByText('Archived Ministry notices · Olostep replay', { exact: true }));
  const oldNotice = scholarship.getByRole('article').filter({ has: page.getByRole('heading', { name: '1 Oct 2026', exact: true }) });
  const newerNotice = scholarship.getByRole('article').filter({ has: page.getByRole('heading', { name: '31 Oct 2026', exact: true }) });
  await fact(oldNotice, 'District deadline', '30 Nov 2026');
  await fact(newerNotice, 'Institute deadline', '30 Nov 2026');
  await fact(newerNotice, 'District deadline', '15 Dec 2026');
  await newerNotice.getByText('Show passages from 31 Oct 2026', { exact: true }).click();
  const href = await newerNotice.getByRole('link', { name: 'Ministry notice from 31 Oct 2026' }).getAttribute('href');
  assert.equal(new URL(href).hostname, 'www.pib.gov.in');
  await advance(scholarship, 'Save a practice follow-up', 'Waiting for district verification');
  await advance(scholarship, 'Allow a scoped read and check', 'Still waiting for this application');
  await advance(scholarship, 'Read the matching district receipt', 'District verification complete');
  await fact(scholarship, 'District receipt', 'district-204');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);

  const desktop = await visit(1280);
  await visible(desktop.page.getByText('Waiting for credit', { exact: true }));
  await visible(desktop.page.getByText('Needs your review', { exact: true }));
  await visible(desktop.page.getByText('Two notices to compare', { exact: true }));
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await visible(refund.getByText('Waiting for credit', { exact: true }));
  await visible(bill.getByText('Needs your review', { exact: true }));
  await visible(scholarship.getByText('Two notices to compare', { exact: true }));
  assert.deepEqual([...sample.errors, ...desktop.errors], []);
  assert.ok([...sample.requests, ...desktop.requests].every(([host, method]) => host === origin && method === 'GET'));
  const privateResponse = await desktop.context.request.get(new URL('/api/private/export', url).href, { failOnStatusCode: false });
  assert.equal(privateResponse.status(), 404);
  const recovery = await desktop.context.newPage();
  await recovery.route('**/demo.json', route => route.fulfill({ status: 503, body: '' }), { times: 1 });
  await recovery.goto(url);
  await visible(recovery.getByRole('link', { name: 'Read the illustrated refund walkthrough' }));
  await recovery.getByRole('button', { name: 'Try again' }).press('Enter');
  await visible(recovery.getByRole('button', { name: 'Check a same-amount credit' }));
  assert.equal(await recovery.locator('#refund .state').evaluate(node => node === document.activeElement), true);
  const noScripts = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 850 } });
  const staticPage = await noScripts.newPage();
  await staticPage.goto(url);
  await visible(staticPage.getByRole('link', { name: 'read the illustrated refund walkthrough' }));
  assert.equal(await staticPage.locator('#loading').isVisible(), false);
  await noScripts.close();
  console.log('Verified mobile keyboard, desktop isolation, exact refund and district receipts, both bill choices, reset and zero external requests.');
} finally {
  await browser.close();
  if (server) {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

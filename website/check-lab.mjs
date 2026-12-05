import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { createPreviewServer } from './preview.mjs';
import { checkFictionalNote } from './check-sample.mjs';

let server;
let browser;

const visible = locator => locator.waitFor({ state: 'visible' });
const focused = locator => locator.evaluate(node => node === document.activeElement);

async function advance(panel, buttonName, title) {
  const button = panel.getByRole('button', { name: buttonName, exact: true });
  await button.press('Enter');
  const state = panel.getByRole('heading', { name: title, exact: true });
  await visible(state);
  assert.equal(await focused(state), true);
}

function fact(panel, term) {
  return panel.locator('dt').filter({ hasText: new RegExp(`^${term}$`) }).locator('..').locator('dd').textContent();
}

async function checkStudyArt(page, fileName) {
  await page.waitForFunction(expected => {
    const art = document.querySelector('.hero-art [aria-hidden="false"] img');
    return art?.complete && art.naturalWidth > 0 && art.currentSrc.endsWith(`/assets/${expected}`);
  }, fileName);
}

async function visit(width, url, { beforeOpen, reducedMotion = 'reduce' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 850 },
    locale: 'en-IN',
    reducedMotion,
    permissions: ['clipboard-read', 'clipboard-write']
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await beforeOpen?.(page);
  assert.equal((await page.goto(url)).status(), 200);
  return { page, errors };
}

async function followSection(page, link, hash) {
  await link.press('Enter');
  await page.waitForURL(url => url.hash === hash);
  try {
    await page.waitForFunction(sectionHash => {
      const header = document.querySelector('.site-header').getBoundingClientRect();
      const section = document.querySelector(sectionHash);
      const gap = Number.parseFloat(getComputedStyle(section).scrollMarginBlockStart) || 0;
      return Math.abs(header.top) <= 2 && Math.abs(section.getBoundingClientRect().top - header.bottom - gap) <= 4;
    }, hash);
  } catch (error) {
    const positions = await page.evaluate(sectionHash => ({
      headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
      sectionTop: document.querySelector(sectionHash).getBoundingClientRect().top
    }), hash);
    throw new Error(`The link to ${hash} did not land below the header. ${JSON.stringify(positions)}`, { cause: error });
  }
}

try {
  let url = process.argv[2];
  if (!url) {
    server = await createPreviewServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}/`;
  }
  browser = await chromium.launch();
  await checkFictionalNote(browser, url);
  const arriving = await visit(390, url, { reducedMotion: 'no-preference' });
  await arriving.page.locator('html[data-hero-arrival]').waitFor({ state: 'attached' });
  const stillEntering = await arriving.page.locator('.hero-actions').evaluate(actions => {
    const animation = actions.getAnimations().find(item => item.animationName === 'hero-arrive');
    if (!animation) return false;
    animation.pause();
    animation.currentTime = 0;
    return true;
  });
  assert.equal(stillEntering, true);
  await arriving.page.getByRole('link', { name: 'Take the walkthrough' }).click();
  await arriving.page.waitForURL(new URL('./walkthrough/', url).href);
  await visible(arriving.page.locator('#tour-title'));
  assert.deepEqual(arriving.errors, []);
  await arriving.page.close();

  const { page, errors } = await visit(320, url);
  const menuButton = page.locator('.menu-toggle');
  const phoneMenu = page.getByRole('banner').locator('#site-menu');
  assert.equal(await phoneMenu.isVisible(), false);
  await menuButton.press('Enter');
  const howLink = phoneMenu.getByRole('link', { name: 'How it works' });
  assert.equal(await focused(howLink), true);
  await howLink.press('Escape');
  assert.equal(await menuButton.getAttribute('aria-expanded'), 'false');
  assert.equal(await focused(menuButton), true);
  await menuButton.press('Enter');
  await followSection(page, howLink, '#how');
  assert.equal(await phoneMenu.isVisible(), false);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.ok(await page.locator('.brand .compact-mark').evaluate(mark => mark.getBoundingClientRect().width >= 16));
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  for (const path of ['./.env', './api/errands', './vercel.json']) {
    assert.equal((await page.request.get(new URL(path, url).href)).status(), 404);
  }
  const lab = page.locator('[data-lab]');
  const refund = lab.locator('[data-lab-tab="refund"]');
  const bill = lab.locator('[data-lab-tab="bill"]');
  const scholarship = lab.locator('[data-lab-tab="scholarship"]');
  const panel = lab.getByRole('tabpanel');
  await visible(panel.getByRole('heading', { name: 'Waiting for credit' }));
  await visible(panel.getByText('Sample records · Open', { exact: true }));
  assert.equal(await page.locator('html[data-hero-arrival]').count(), 0);
  await checkStudyArt(page, 'case-refund-small.webp');
  assert.equal(await page.locator('[data-study="refund"]').getAttribute('aria-pressed'), 'true');
  const studyLink = page.locator('#study-case-link');
  for (const study of ['bill', 'scholarship', 'refund']) {
    const button = page.locator(`button[data-study="${study}"]`);
    await button.press('Enter');
    assert.equal(await focused(button), true);
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('button[data-study][aria-pressed="true"]').count(), 1);
    await checkStudyArt(page, `case-${study}-small.webp`);
    assert.equal(await studyLink.evaluate(link => link.hash), '#try');
    await studyLink.press('Enter');
    await page.waitForURL(address => address.hash === '#try');
    assert.equal(await lab.locator(`[data-lab-tab="${study}"]`).getAttribute('aria-selected'), 'true');
  }

  await refund.press('ArrowRight');
  assert.equal(await focused(bill), true);
  assert.equal(await bill.getAttribute('aria-selected'), 'true');
  assert.equal(await panel.getAttribute('aria-labelledby'), await bill.getAttribute('id'));
  await bill.press('End');
  assert.equal(await focused(scholarship), true);
  await scholarship.press('ArrowRight');
  assert.equal(await focused(refund), true);

  await advance(panel, 'Check a same-amount credit', 'Credit for a different return');
  assert.equal(await fact(panel, 'Credit belongs to'), 'another-practice-return');
  assert.equal(await lab.getAttribute('data-lab-tone'), 'waiting');
  await advance(panel, 'Check the next credit', 'Refund verified');
  assert.equal(await fact(panel, 'Ledger receipt'), 'demo-posted-refund');
  assert.equal(await lab.getAttribute('data-lab-tone'), 'confirmed');
  assert.equal(await panel.locator('.lab-print').evaluate(print => getComputedStyle(print).display), 'none');

  await bill.click();
  await advance(panel, 'Leave unpaid', 'Left unpaid');
  assert.equal(await fact(panel, 'Payment attempts'), '0');
  await advance(panel, 'Review the bill again', 'Your bill went up');
  await advance(panel, 'Approve ₹1,180 once', 'Payment approved');
  await advance(panel, 'Check practice payment', 'Payment accepted');
  const accepted = await fact(panel, 'Payment reference');
  assert.ok(accepted.startsWith('payment-'));
  assert.equal(await lab.getAttribute('data-lab-tone'), 'waiting');
  await advance(panel, 'Read matching settlement', 'Bill settled');
  assert.equal(await fact(panel, 'Payment reference'), accepted);
  assert.equal(await fact(panel, 'Standing limit'), '₹900');

  await scholarship.click();
  await advance(panel, 'Compare archived notices', 'District deadline revised');
  const table = panel.getByRole('table', { name: 'Archived Ministry notices' });
  const firstDistrict = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'District' }) });
  const revisedInstitute = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Institute' }) });
  assert.deepEqual(await firstDistrict.getByRole('cell').allTextContents(), ['30 Nov 2026', '15 Dec 2026']);
  assert.deepEqual(await revisedInstitute.getByRole('cell').allTextContents(), ['15 Nov 2026', '30 Nov 2026']);
  await panel.getByText('Read the source passages', { exact: true }).click();
  await visible(panel.getByRole('link', { name: 'Ministry notice from 31 Oct 2026' }));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await advance(panel, 'Save a practice follow-up', 'Waiting for district verification');
  await advance(panel, 'Allow a scoped read and check', 'Receipt for a different application');
  assert.equal(await fact(panel, 'Receipt belongs to'), 'nmmss-999');
  await advance(panel, 'Read the matching district receipt', 'District verification complete');
  assert.equal(await fact(panel, 'District receipt'), 'district-204');

  await refund.click();
  await visible(panel.getByRole('heading', { name: 'Refund verified' }));
  await advance(panel, 'Replay refund', 'Waiting for credit');
  await page.getByRole('link', { name: 'Try the bill decision' }).click();
  assert.equal(new URL(page.url()).hash, '#try');
  assert.equal(await bill.getAttribute('aria-selected'), 'true');
  await page.getByRole('button', { name: 'Copy commands' }).click();
  await visible(page.getByRole('button', { name: 'Copied', exact: true }));
  assert.deepEqual((await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/), [
    'git clone https://github.com/Junaid2-7777/relay-desk.git',
    'cd relay-desk',
    'npm start'
  ]);
  await page.getByRole('link', { name: 'Try all sample cases' }).click();
  await visible(page.getByRole('heading', { name: 'Your morning brief' }));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole('link', { name: 'Back to product site' }).click();
  assert.equal(page.url(), new URL('./', url).href);
  assert.equal(await page.locator('html[data-motion]').count(), 0);
  const footer = page.getByRole('navigation', { name: 'Footer navigation', exact: true });
  await visible(footer);
  for (const hash of ['#how', '#try', '#evidence', '#setup']) {
    assert.equal(await footer.locator(`a[href="${hash}"]`).count(), 1);
  }
  await followSection(page, footer.locator('a[href="#setup"]'), '#setup');
  await page.waitForFunction(() => {
    for (let node = document.querySelector('#setup-title'); node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) === 0 || style.visibility !== 'visible') return false;
    }
    return true;
  });
  const backToTop = page.locator('.site-footer').getByRole('link', { name: 'Back to top', exact: true });
  await backToTop.scrollIntoViewIfNeeded();
  await backToTop.focus();
  await backToTop.press('Enter');
  await page.waitForURL(address => address.hash === '#top');
  await page.waitForFunction(() => window.scrollY <= 2);
  assert.deepEqual(errors, []);

  let blocked = true;
  const desktop = await visit(1280, url, {
    beforeOpen: page => page.route('**/practice/demo.json', route => {
      if (!blocked) return route.continue();
      blocked = false;
      return route.fulfill({ status: 503, body: '' });
    })
  });
  const retry = desktop.page.getByRole('button', { name: 'Try again', exact: true });
  await visible(retry);
  await advance(desktop.page.getByRole('tabpanel'), 'Try again', 'Waiting for credit');
  assert.deepEqual(desktop.errors, []);

  const showcase = await visit(1440, url, { reducedMotion: 'no-preference' });
  const showcasePage = showcase.page;
  await showcasePage.locator('html[data-motion]').waitFor({ state: 'attached' });
  const header = showcasePage.locator('.site-header');
  assert.equal(await header.getAttribute('data-scrolled'), null);
  assert.equal(await header.locator('[data-section-link][aria-current="location"]').count(), 0);
  await showcasePage.locator('html[data-hero-arrival]').waitFor({ state: 'attached' });
  assert.equal(await showcasePage.locator('.hero-line > span').first().evaluate(line => getComputedStyle(line).animationName), 'headline-arrive');
  await checkStudyArt(showcasePage, 'case-refund.webp');
  const stage = showcasePage.locator('.demo-stage');
  await stage.scrollIntoViewIfNeeded();
  const bounds = await stage.boundingBox();
  await showcasePage.mouse.move(bounds.x + bounds.width * .72, bounds.y + bounds.height / 2);
  await showcasePage.locator('.demo-stage[data-lit]').waitFor({ state: 'attached' });
  assert.notEqual(await stage.evaluate(node => node.style.getPropertyValue('--photo-x')), '0.0px');
  await showcasePage.mouse.move(5, 8);
  await showcasePage.locator('.demo-stage[data-lit]').waitFor({ state: 'detached' });

  const activeLab = showcasePage.locator('[data-lab]');
  const tabOffset = () => activeLab.getByRole('tablist').evaluate(tabs =>
    tabs.getBoundingClientRect().top - tabs.closest('.demo-stage').getBoundingClientRect().top);
  const stageBefore = await tabOffset();
  await advance(activeLab.getByRole('tabpanel'), 'Check a same-amount credit', 'Credit for a different return');
  assert.equal(await activeLab.getAttribute('data-lab-change'), 'check');
  assert.equal(await activeLab.locator('.lab-print').evaluate(print => getComputedStyle(print).animationName), 'lab-print-pass');
  await advance(activeLab.getByRole('tabpanel'), 'Check the next credit', 'Refund verified');
  const stageAfter = await tabOffset();
  assert.ok(Math.abs(stageAfter - stageBefore) <= 1, 'The receipt update moved its tabs.');
  for (const hash of ['#how', '#evidence', '#setup']) {
    await followSection(showcasePage, header.locator(`[data-section-link][href="${hash}"]`), hash);
    await header.locator(`[data-section-link][href="${hash}"][aria-current="location"]`).waitFor({ state: 'attached' });
    assert.equal(await header.locator('[data-section-link][aria-current="location"]').count(), 1);
  }
  await showcasePage.locator('.site-header[data-scrolled]').waitFor({ state: 'attached' });
  const progress = header.locator('.reading-progress');
  const progressRatio = await progress.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a);
  assert.ok(progressRatio > 0 && progressRatio < 1, `Expected page reading progress, got ${progressRatio}.`);
  await showcasePage.locator('#evidence [data-reveal][data-revealed], #evidence[data-reveal][data-revealed]')
    .first().waitFor({ state: 'attached' });
  await showcasePage.locator('#evidence [data-enter][data-entered]').first().waitFor({ state: 'attached' });
  await showcasePage.emulateMedia({ reducedMotion: 'reduce' });
  await showcasePage.evaluate(() => new Promise(resolve => {
    // A manual scroll immediately after fragment navigation must take precedence.
    window.addEventListener('hashchange', () => {
      const header = document.querySelector('.site-header').getBoundingClientRect();
      const flow = document.querySelector('#how').getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + flow.top - header.bottom + 8, behavior: 'instant' });
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }, { once: true });
    window.location.hash = '#evidence';
  }));
  await header.locator('[data-section-link][href="#how"][aria-current="location"]').waitFor({ state: 'attached' });
  await showcasePage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await showcasePage.locator('.site-header[data-scrolled], [data-section-link][aria-current="location"]')
    .first().waitFor({ state: 'detached' });
  await showcasePage.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active', colorScheme: 'dark' });
  await showcasePage.evaluate(() => { document.documentElement.style.fontSize = '275%'; });
  await showcasePage.waitForFunction(() => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const root = getComputedStyle(document.documentElement);
    return root.fontSize === '44px' && Math.abs(parseFloat(root.scrollPaddingBlockStart) - header.height) <= 1;
  });
  await followSection(showcasePage, header.locator('[data-section-link][href="#how"]'), '#how');
  await header.locator('[data-section-link][href="#how"][aria-current="location"]').waitFor({ state: 'attached' });
  assert.deepEqual(showcase.errors, []);

  console.log('Verified responsive case artwork, keyboard study selection, all three demos, receipt lighting and motion, reading progress, section reveals, sticky navigation, setup copy, footer links and reduced motion.');
} finally {
  await browser?.close();
  if (server) {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

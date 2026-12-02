import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { createPreviewServer } from './preview.mjs';

const chapterIds = [
  'start-a-note', 'return-to-the-desk', 'drafts-and-backups', 'practice-permissions',
  'refunds', 'visits', 'bills', 'scholarships', 'source-checks', 'planner', 'run-it'
];
const replayCases = [
  ['Refund', 'refunds', 'refund'], ['Bill', 'bills', 'bill'], ['Scholarship', 'scholarships', 'scholarship']
];
const walkthroughLink = 'a[href="./walkthrough/"], a[href="/walkthrough/"]';
let server;
let browser;

async function openPage(url, width, { javaScriptEnabled = true, beforeOpen } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 850 },
    javaScriptEnabled,
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write']
  });
  const page = await context.newPage();
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await beforeOpen?.(page);
  assert.equal((await page.goto(String(url))).status(), 200);
  return { page, errors };
}

async function checkChapters(page) {
  const chapters = page.locator('.tour-chapter[id][data-chapter]');
  const chapterDetails = await chapters.evaluateAll(sections => sections.map(section => ({
    id: section.id,
    heading: section.querySelector('h2[id]')?.id,
    label: section.getAttribute('aria-labelledby'),
    steps: section.querySelectorAll('li[data-tour-step]').length
  })));
  assert.deepEqual(chapterDetails.map(({ id }) => id), chapterIds);
  for (const { id, heading, label, steps } of chapterDetails) {
    assert.equal(heading, `${id}-title`);
    assert.equal(label, heading);
    assert.ok(steps >= 3, `Expected at least three steps for ${id}.`);
  }
  const chapterLinks = await page.locator('#tour-index a[href^="#"]')
    .evaluateAll(links => links.map(link => link.hash.slice(1)));
  assert.deepEqual(chapterLinks, chapterIds);
  const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
  assert.equal(ids.length, new Set(ids).size, 'Expected unique fragment targets throughout the guide.');
}

async function keyboardJump(page, link, hash) {
  await link.press('Enter');
  await page.waitForURL(url => url.hash === hash);
  await page.locator(`${hash} h2`).waitFor({ state: 'visible' });
  if (await page.locator('body[data-tour-mode]').count()) {
    const id = hash.slice(1);
    await page.waitForFunction(headingId => document.activeElement.id === headingId, `${id}-title`);
    await checkCurrentChapter(page, id);
    await checkAnchorClearance(page, id);
  }
}

async function checkCurrentChapter(page, id) {
  const active = page.locator('#tour-index a[aria-current="location"]');
  await active.and(page.locator(`a[href="#${id}"]`)).waitFor({ state: 'attached' });
  assert.equal(await active.count(), 1);
}

async function checkAnchorClearance(page, id) {
  await page.waitForFunction(anchor => {
    const top = document.getElementById(anchor).getBoundingClientRect().top;
    const header = document.querySelector('.tour-header').getBoundingClientRect();
    const prompt = document.querySelector('#tour-index-panel > summary').getBoundingClientRect();
    const indexIsSticky = prompt.height > 0 && Math.abs(prompt.top - header.bottom) < 3;
    const stickyBottom = indexIsSticky ? prompt.bottom : header.bottom;
    return Math.abs(header.top) < 2 && top >= stickyBottom - 2 && top < innerHeight / 2;
  }, id);
}

async function checkIllustrations(page, site) {
  const images = await page.locator('.tour-chapter img[src]').evaluateAll(elements => elements.map(image => image.src));
  await Promise.all([...new Set(images)].map(async source => {
    const address = new URL(source);
    assert.equal(address.origin, site.origin);
    const response = await fetch(address, { method: 'HEAD' });
    assert.equal(response.status, 200, address.pathname);
    assert.match(response.headers.get('content-type'), /^image\//);
  }));
}

async function checkShareImage(page, site, expectedPath, expectedFile) {
  const canonical = new URL(await page.locator('link[rel="canonical"]').getAttribute('href'));
  const source = new URL(await page.locator('meta[property="og:image"]').getAttribute('content'));
  assert.equal(canonical.pathname, expectedPath);
  assert.equal(source.origin, canonical.origin);
  assert.equal(source.pathname, `/assets/${expectedFile}`);
  assert.equal(await page.locator('meta[property="og:image:width"]').getAttribute('content'), '1200');
  assert.equal(await page.locator('meta[property="og:image:height"]').getAttribute('content'), '630');
  const response = await fetch(new URL(source.pathname, site), { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^image\/jpeg\b/);
}

async function checkChapterSearch(page) {
  const index = page.locator('#tour-index');
  const search = index.getByRole('searchbox', { name: 'Find a feature' });
  await search.fill('no such feature xzx');
  await index.getByText('No matching chapters.', { exact: false }).waitFor();
  assert.equal(await index.locator('a[href^="#"]:visible').count(), 0);
  await search.fill('CrústData');
  assert.equal(await index.locator('a[href^="#"]:visible').count(), 1);
  await index.getByRole('link', { name: /Company and equipment checks/ }).waitFor();
  await search.press('Enter');
  await page.waitForURL(url => url.hash === '#source-checks');
  await page.waitForFunction(() => document.activeElement.id === 'source-checks-title');
  await checkCurrentChapter(page, 'source-checks');
  await checkAnchorClearance(page, 'source-checks');
  assert.equal(await search.inputValue(), '');
  assert.equal(await index.locator('a[href^="#"]:visible').count(), chapterIds.length);
}

async function checkTextResize(route, width) {
  const enlarged = await openPage(route, width, {
    beforeOpen: page => page.route('**/site.css', async request => {
      const stylesheet = await request.fetch();
      const enlargedText = `${await stylesheet.text()}\nhtml { font-size: 200% !important; }`;
      await request.fulfill({ response: stylesheet, body: enlargedText });
    })
  });
  const surface = route.pathname === '/walkthrough/' ? 'body[data-tour-mode="guided"]' : '#lab-result';
  await enlarged.page.locator(surface).waitFor({ state: 'attached' });
  await enlarged.page.evaluate(() => document.fonts.ready);
  const layout = await enlarged.page.evaluate(() => ({
    rootFont: getComputedStyle(document.documentElement).fontSize,
    viewportWidth: innerWidth,
    pageWidth: document.documentElement.scrollWidth
  }));
  assert.equal(layout.rootFont, '32px');
  assert.ok(layout.pageWidth <= layout.viewportWidth, `${route.pathname} overflows at ${width}px with 200% text size.`);
  assert.deepEqual(enlarged.errors, []);
  await enlarged.page.close();
}

async function checkPracticeLoading(site) {
  const ready = Promise.withResolvers();
  const { page, errors } = await openPage(new URL('./practice/', site), 390, {
    beforeOpen: page => page.route('**/demo.json', async route => {
      await ready.promise;
      await route.continue();
    })
  });
  const footerBelowFold = () => page.locator('footer').evaluate(node => node.getBoundingClientRect().top >= innerHeight);
  try {
    await page.locator('#loading').waitFor({ state: 'visible' });
    assert.ok(await footerBelowFold(), 'The footer should stay below the first screen while sample records load.');
  } finally {
    ready.resolve();
  }
  await page.locator('#cases').waitFor({ state: 'visible' });
  assert.ok(await footerBelowFold());
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  let address = process.argv[2];
  if (!address) {
    server = await createPreviewServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    address = `http://127.0.0.1:${server.address().port}/`;
  }
  const site = new URL('/', address);
  const route = new URL('./walkthrough/', site);
  const canonical = await fetch(new URL('./walkthrough?from=smoke', site), { redirect: 'manual' });
  assert.equal(canonical.status, 308);
  assert.equal(new URL(canonical.headers.get('location'), site).href, `${route.href}?from=smoke`);
  const html = await fetch(route);
  assert.equal(html.status, 200);
  assert.match(html.headers.get('content-type'), /^text\/html\b/);
  assert.match(html.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(html.headers.get('x-content-type-options'), 'nosniff');
  assert.doesNotMatch(await html.text(), /<!-- tour-chapters -->/);
  for (const privatePath of ['./walkthrough/chapters.html', './walkthrough/.env', './.env', './api/errands']) {
    assert.equal((await fetch(new URL(privatePath, site))).status, 404, privatePath);
  }

  browser = await chromium.launch();
  const { page, errors } = await openPage(site, 1440);
  await checkShareImage(page, site, '/', 'share-home.jpg');
  assert.ok(await page.locator('nav').locator(walkthroughLink).first().isVisible());
  const inlineGuide = page.locator('#lab-walkthrough');
  for (const [tab, chapter] of replayCases) {
    await page.getByRole('tab', { name: tab, exact: true }).press('Enter');
    assert.equal(await inlineGuide.evaluate(link => link.hash), `#${chapter}`);
  }
  await inlineGuide.press('Enter');
  await page.waitForURL(url => url.pathname === '/walkthrough/' && url.hash === '#scholarships');
  await page.locator('#scholarships h2').waitFor();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Product site' }).press('Enter');
  await page.waitForURL(site.href);
  const footerLink = page.locator('footer').locator(walkthroughLink).first();
  await footerLink.waitFor({ state: 'visible' });
  await footerLink.press('Enter');
  await page.waitForURL(route.href);
  await page.getByRole('heading', { level: 1 }).waitFor();
  assert.match(await page.title(), /Relay Desk/i);
  await checkChapters(page);
  await checkIllustrations(page, site);
  await checkShareImage(page, site, '/walkthrough/', 'share-walkthrough.jpg');
  await page.locator('body[data-tour-mode="guided"]').waitFor({ state: 'attached' });
  await checkChapterSearch(page);

  await keyboardJump(page, page.locator('#tour-index a[href="#refunds"]'), '#refunds');
  const chapter = page.locator('#refunds');
  const steps = chapter.locator('li[data-tour-step]');
  const firstHeading = steps.nth(0).getByRole('heading', { level: 3 });
  const secondHeading = steps.nth(1).getByRole('heading', { level: 3 });
  assert.equal(await chapter.locator('li[data-tour-step]:visible').count(), 1);
  await firstHeading.waitFor();
  await chapter.getByRole('button', { name: 'Next step', exact: true }).press('Enter');
  await secondHeading.waitFor();
  assert.ok(await secondHeading.evaluate(heading => heading === document.activeElement));
  await chapter.getByRole('button', { name: 'Previous step', exact: true }).press('Enter');
  await firstHeading.waitFor();
  assert.ok(await firstHeading.evaluate(heading => heading === document.activeElement));
  const markers = chapter.locator('button[data-step-marker]');
  assert.equal(await markers.count(), await steps.count());
  await markers.last().press('Enter');
  const lastHeading = steps.last().getByRole('heading', { level: 3 });
  await lastHeading.waitFor();
  assert.ok(await lastHeading.evaluate(heading => heading === document.activeElement));

  await page.getByRole('button', { name: 'Show all steps', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Show one step at a time', exact: true }).waitFor();
  assert.equal(await chapter.locator('li[data-tour-step]:visible').count(), await steps.count());
  await page.getByRole('button', { name: 'Show one step at a time', exact: true }).press('Enter');
  await page.locator('body[data-tour-mode="guided"]').waitFor({ state: 'attached' });
  assert.equal(await chapter.locator('li[data-tour-step]:visible').count(), 1);

  await keyboardJump(page, page.locator('#tour-index a[href="#return-to-the-desk"]'), '#return-to-the-desk');
  const returning = page.locator('#return-to-the-desk');
  const firstIllustration = returning.locator('figure[data-visual-step="1"]');
  const secondIllustration = returning.locator('figure[data-visual-step="2"]');
  await firstIllustration.waitFor({ state: 'visible' });
  await returning.getByRole('button', { name: 'Next step', exact: true }).press('Enter');
  await firstIllustration.waitFor({ state: 'hidden' });
  const screenshotLink = secondIllustration.locator('[data-tour-image]');
  await screenshotLink.waitFor({ state: 'visible' });
  const illustrationSource = await screenshotLink.evaluate(link => link.href);
  await screenshotLink.press('Enter');
  const imageDialog = page.getByRole('dialog');
  await imageDialog.waitFor({ state: 'visible' });
  const closeImage = imageDialog.getByRole('button', { name: 'Close image' });
  assert.ok(await closeImage.evaluate(button => button === document.activeElement));
  assert.equal(await imageDialog.locator('img').evaluate(image => image.src), illustrationSource);
  assert.equal(await imageDialog.locator('img').getAttribute('alt'), await screenshotLink.locator('img').getAttribute('alt'));
  await closeImage.press('Escape');
  await imageDialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(source => document.activeElement?.href === source, illustrationSource);

  await keyboardJump(page, page.locator('#tour-index a[href="#bills"]'), '#bills');
  const bills = page.locator('#bills');
  await bills.locator('button[data-step-marker][aria-controls="bills-step-4"]').press('Enter');
  await bills.getByRole('button', { name: 'Copy step link', exact: true }).press('Enter');
  await bills.getByRole('button', { name: 'Link copied', exact: true }).waitFor();
  const copiedStep = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(copiedStep, new URL('#bills-step-4', route).href);

  await keyboardJump(page, page.locator('#tour-index a[href="#run-it"]'), '#run-it');
  await page.locator('#run-it button[data-step-marker][aria-controls="run-it-step-2"]').press('Enter');
  await page.getByRole('button', { name: 'Copy commands · private desk', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Copied · private desk', exact: true }).waitFor();
  assert.deepEqual((await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/), [
    'git clone https://github.com/Junaid2-7777/relay-desk.git', 'cd relay-desk', 'npm start'
  ]);

  for (const [, chapterId, practiceId] of replayCases) {
    const replayLink = page.locator(`#${chapterId} .chapter-links a[href="../practice/#${practiceId}"]`);
    assert.equal(await replayLink.count(), 1);
  }
  await page.locator('#refunds .chapter-links a[href="../practice/#refund"]').press('Enter');
  await page.waitForURL(url => url.pathname === '/practice/' && url.hash === '#refund');
  await page.getByRole('heading', { name: 'Your morning brief' }).waitFor();
  await page.locator('#refund').getByRole('heading', { name: 'Check for the shop credit' }).waitFor();
  const practiceNavigation = page.getByRole('navigation', { name: 'Product navigation' });
  const backToProduct = practiceNavigation.getByRole('link', { name: 'Back to product site', exact: true });
  assert.equal(await backToProduct.evaluate(link => link.href), site.href);
  await practiceNavigation.getByRole('link', { name: 'Walkthrough', exact: true }).press('Enter');
  await page.waitForURL(route.href);
  const wordmark = checkedPage => checkedPage.getByRole('banner').getByRole('link', { name: 'Relay Desk home', exact: true });
  await wordmark(page).press('Enter');
  await page.waitForURL(site.href);
  await page.goto(new URL('#evidence', site).href);
  await wordmark(page).press('Enter');
  await page.waitForURL(site.href);
  await page.goto(new URL('practice/#refund', site).href);
  await wordmark(page).press('Enter');
  await page.waitForURL(site.href);
  assert.deepEqual(errors, []);

  const phone = await openPage(copiedStep, 320);
  const deepStep = phone.page.locator('#bills-step-4');
  await deepStep.waitFor({ state: 'visible' });
  assert.equal(await phone.page.locator('#bills li[data-tour-step]:visible').count(), 1);
  assert.equal(await phone.page.locator('[data-step-marker][aria-current="step"][aria-controls="bills-step-4"]').count(), 1);
  await checkCurrentChapter(phone.page, 'bills');
  await checkAnchorClearance(phone.page, 'bills-step-4');
  const indexPanel = phone.page.locator('#tour-index-panel');
  const summary = indexPanel.locator('summary');
  assert.equal(await indexPanel.getAttribute('open'), null);
  await summary.press('Enter');
  await indexPanel.locator('a[href="#bills"]').press('Escape');
  assert.equal(await indexPanel.getAttribute('open'), null);
  assert.ok(await summary.evaluate(element => element === document.activeElement));
  await summary.press('Enter');
  await keyboardJump(phone.page, indexPanel.locator('a[href="#scholarships"]'), '#scholarships');
  assert.equal(await indexPanel.getAttribute('open'), null);
  assert.ok(await phone.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(phone.errors, []);

  const mobile = await openPage(new URL('#source-checks', route), 320, { javaScriptEnabled: false });
  await checkChapters(mobile.page);
  assert.equal(await mobile.page.locator('body[data-tour-mode]').count(), 0);
  const mobileSteps = mobile.page.locator('li[data-tour-step]');
  assert.equal(await mobile.page.locator('li[data-tour-step]:visible').count(), await mobileSteps.count());
  await keyboardJump(mobile.page, mobile.page.locator('#tour-index a[href="#bills"]'), '#bills');
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(mobile.errors, []);

  for (const width of [320, 781]) await checkTextResize(route, width);
  for (const width of [320, 390]) await checkTextResize(site, width);
  await checkPracticeLoading(site);

  console.log('Verified the walkthrough route, all 11 chapters, search, guided and complete modes, screenshot zoom, shared step links, sticky keyboard navigation, 200% text resize, script-free reading, the practice round trip and wordmark home links.');
} finally {
  await browser?.close();
  if (server) {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

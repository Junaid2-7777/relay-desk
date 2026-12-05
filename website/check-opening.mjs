import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { createPreviewServer } from './preview.mjs';

let server;
let browser;

async function withPage(options, check) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 850 },
    reducedMotion: 'no-preference',
    ...options
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      // Capture even a brief opening on a visit that should bypass it.
      window.openingAppeared = false;
      new MutationObserver(records => {
        if (document.documentElement?.hasAttribute('data-opening') || records.some(record => record.oldValue === 'loading')) {
          window.openingAppeared = true;
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-opening'], attributeOldValue: true });
    });
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function withHeldResource(page, url, path, check, waitUntil = 'domcontentloaded') {
  const address = new URL(path, url).href;
  const gate = Promise.withResolvers();
  await page.route(address, async route => {
    await gate.promise;
    await route.continue();
  });
  try {
    const [, response] = await Promise.all([
      page.waitForRequest(address),
      page.goto(url, { waitUntil })
    ]);
    assert.equal(response.status(), 200);
    await check(gate.resolve);
  } finally {
    gate.resolve();
    await page.unrouteAll({ behavior: 'wait' });
  }
}

async function checkCover(page) {
  const cover = page.locator('#desk-opening');
  await page.locator('html[data-opening="loading"]').waitFor({ state: 'attached' });
  await cover.waitFor({ state: 'visible' });
  assert.ok(await cover.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.top <= 1 && bounds.left <= 1 && bounds.right >= document.documentElement.clientWidth - 1
      && bounds.bottom >= innerHeight - 1;
  }), 'The opening should cover the viewport while the selected artwork loads.');
  await cover.locator('[data-opening-skip]').waitFor({ state: 'visible' });
}

async function waitForDesk(page, timeout) {
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-opening'), null, { timeout });
  await page.locator('#desk-opening').waitFor({ state: 'hidden', timeout });
  await page.locator('#study-case-link').click({ trial: true, timeout });
}

async function checkBypass(page) {
  assert.equal(await page.locator('html[data-opening]').count(), 0);
  assert.equal(await page.locator('#desk-opening').isVisible(), false);
  assert.equal(Boolean(await page.evaluate(() => window.openingAppeared)), false, 'This visit briefly entered the opening.');
  await page.locator('#hero-title').waitFor({ state: 'visible' });
}

async function checkScrollArt(page, reduced) {
  const supported = await page.evaluate(() => CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: entry 0% exit 100%'));
  if (!supported) return;
  const art = page.locator('.hero-art');
  const start = await art.evaluate(element => getComputedStyle(element).transform);
  await page.evaluate(() => new Promise(resolve => {
    window.scrollTo({ top: innerHeight * .55, behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  assert.ok(await page.evaluate(() => scrollY > 0));
  if (reduced) {
    assert.equal(start, 'none');
    assert.equal(await art.evaluate(element => getComputedStyle(element).transform), 'none');
  } else {
    await page.waitForFunction(previous => getComputedStyle(document.querySelector('.hero-art')).transform !== previous, start);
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
  await withPage({}, async page => {
    await withHeldResource(page, url, './assets/case-refund.webp', async release => {
      await checkCover(page);
      assert.equal(await page.locator('.hero-art [aria-hidden="false"] img').evaluate(image => image.complete), false);
      release();
      await waitForDesk(page, 4000);
      assert.ok(await page.locator('.hero-art [aria-hidden="false"] img').evaluate(image => image.complete && image.naturalWidth > 0));
      assert.ok(await page.locator('#hero-title').evaluate(title =>
        getComputedStyle(title).fontFamily.includes('Instrument Serif') && document.fonts.check('32px "Instrument Serif"')));
      await page.getByRole('tabpanel').getByRole('button', { name: 'Check a same-amount credit' }).waitFor();
    });
    await checkScrollArt(page, false);
    await page.getByRole('link', { name: 'Take the walkthrough', exact: true }).click();
    await page.waitForURL(new URL('./walkthrough/', url).href);
    await page.getByRole('banner').getByRole('link', { name: 'Relay Desk home' }).click();
    await page.waitForURL(new URL('./', url).href);
    await checkBypass(page);
  });

  // The first response can draw a usable cover while the page stylesheet is in flight.
  await withPage({}, async page => {
    await withHeldResource(page, url, './site.css', async release => {
      await checkCover(page);
      release();
      await waitForDesk(page, 4000);
    }, 'commit');
  });

  // The mounted desk preview is below the fold. Its readiness also gates the reveal.
  await withPage({}, async page => {
    await withHeldResource(page, url, './assets/walkthrough/desk-overview.webp', async release => {
      await checkCover(page);
      await page.waitForFunction(() => Number(document.querySelector('[data-opening-count]').textContent) > 0);
      assert.ok(await page.locator('[data-opening-count]').evaluate(node => Number(node.textContent) < 100));
      release();
      await waitForDesk(page, 4000);
      assert.equal(await page.locator('[data-opening-count]').textContent(), '100');
    });
  });

  await withPage({ viewport: { width: 390, height: 844 } }, async page => {
    await withHeldResource(page, url, './assets/case-refund-small.webp', async () => {
      await checkCover(page);
      await page.locator('[data-opening-skip]').press('Enter');
      await waitForDesk(page, 1500);
      assert.equal(await page.locator('.hero-art [aria-hidden="false"] img').evaluate(image => image.complete), false);
    });
  });

  await withPage({}, async page => {
    await withHeldResource(page, url, './assets/case-refund.webp', async () => {
      await checkCover(page);
      const coveredAt = await page.evaluate(() => performance.now());
      // Keep the request pending past the entrance animation.
      await page.waitForFunction(start => performance.now() - start >= 1000, coveredAt);
      assert.equal(await page.locator('html').getAttribute('data-opening'), 'loading');
      // Allow the five-second deadline, the cover turn and a scheduling margin.
      await waitForDesk(page, 5250);
      assert.equal(await page.locator('.hero-art [aria-hidden="false"] img').evaluate(image => image.complete), false);
    });
  });

  await withPage({ reducedMotion: 'reduce' }, async page => {
    await withHeldResource(page, url, './assets/case-refund.webp', async () => {
      await checkBypass(page);
      await checkScrollArt(page, true);
    });
  });
  await withPage({}, async page => {
    await withHeldResource(page, new URL('#evidence', url).href, './assets/case-refund.webp', async () => {
      await checkBypass(page);
      assert.equal(new URL(page.url()).hash, '#evidence');
      await page.waitForFunction(() => {
        const target = document.querySelector('#evidence').getBoundingClientRect();
        return target.top >= 0 && target.top < innerHeight / 2;
      });
    });
  });
  await withPage({ javaScriptEnabled: false }, async page => {
    await page.goto(url);
    await checkBypass(page);
    await page.getByRole('link', { name: 'Take the walkthrough', exact: true }).click({ trial: true });
  });
  console.log('Verified the cold opening, responsive artwork, keyboard skip, stalled asset recovery, direct and return visits, script-free access, and scroll motion with both motion preferences.');
} finally {
  await browser?.close();
  if (server) {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

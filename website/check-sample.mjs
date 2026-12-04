import assert from 'node:assert/strict';

export async function checkFictionalNote(browser, home) {
  const context = await browser.newContext({ viewport: { width: 320, height: 820 }, locale: 'en-IN' });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(home);
    await page.getByRole('link', { name: 'Try your own fictional note' }).press('Enter');
    await page.waitForURL(new URL('./sample/', home).href);
    await page.evaluate(() => document.fonts.ready);
    const requests = [];
    page.on('request', request => requests.push([request.method(), request.url()]));
    await page.getByLabel('What are you waiting for?').fill('My fictional lamp is at the repair shop.');
    await page.getByLabel('What would settle it?').fill('Returned to me');
    await page.getByLabel('Your next check').fill('2026-12-06');
    await page.getByRole('button', { name: 'Save note' }).press('Enter');
    assert.equal(await page.locator('#saved-title').evaluate(node => node === document.activeElement), true);
    await page.getByRole('button', { name: 'Edit note, goal or date' }).press('Enter');
    await page.getByLabel('What would settle it?').fill('I pick up the working lamp.');
    await page.getByLabel('Your next check').fill('2026-12-05');
    await page.getByRole('button', { name: 'Save note' }).press('Enter');
    await page.getByRole('button', { name: 'Advance one day' }).press('Enter');
    assert.equal(await page.locator('#status').textContent(), 'Open · Due today');
    await page.getByLabel('Record progress in your own words').fill('Shop says it ordered a part.');
    await page.getByRole('button', { name: 'Save progress' }).press('Enter');
    assert.equal(await page.locator('#status').textContent(), 'Open · Due today');
    assert.deepEqual(requests, [], 'Typing, saving and checking the sample made a request.');
    await page.reload();
    await page.locator('#errand').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#saved-goal').textContent(), 'I pick up the working lamp.');
    assert.match(await page.getByRole('listitem').innerText(), /You recorded “Shop says it ordered a part.”/);
    assert.equal(await page.locator('#status').textContent(), 'Open · Due today');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.ok(requests.every(([method, address]) =>
      method === 'GET' && new URL(address).origin === new URL(home).origin && !new URL(address).search));
    await page.getByRole('button', { name: 'Discard sample', exact: true }).press('Enter');
    await page.getByRole('button', { name: 'Keep sample' }).press('Enter');
    assert.equal(await page.locator('#errand').isVisible(), true);
    await page.getByRole('button', { name: 'Discard sample', exact: true }).press('Enter');
    await page.getByRole('dialog').getByRole('button', { name: 'Discard sample' }).press('Enter');
    assert.equal(await page.locator('#note').inputValue(), '');
    assert.equal(await page.locator('#saved-note').textContent(), '');
    assert.equal(await page.locator('#updates').textContent(), '');
    await page.reload();
    await page.locator('#editor').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#note').inputValue(), '');
    assert.equal(await page.locator('#today').textContent(), '4 December 2026');
    assert.deepEqual(errors, []);
    const blocked = await context.newPage();
    await blocked.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Storage is blocked'); } });
    });
    await blocked.goto(new URL('./sample/', home).href);
    await blocked.locator('#storage-warning').waitFor({ state: 'visible' });
    await blocked.getByLabel('What are you waiting for?').fill('A fictional repair');
    await blocked.getByRole('button', { name: 'Save note' }).press('Enter');
    assert.equal(await blocked.locator('#saved-note').textContent(), 'A fictional repair');
    await blocked.reload();
    await blocked.locator('#editor').waitFor({ state: 'visible' });
    assert.equal(await blocked.locator('#note').inputValue(), '');
  } finally {
    await context.close();
  }
}

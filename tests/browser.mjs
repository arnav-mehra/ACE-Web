import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { context } from 'esbuild';

const server = await context({ write: false });
const { port } = await server.serve({ host: '127.0.0.1', port: 0, servedir: 'dist' });
let browser;
try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.setDefaultTimeout(6000);
    const square = id => page.locator('[data-square="' + id + '"]');
    const status = text => page.getByRole('status').getByText(text).waitFor();
    const reset = side => page.getByRole('button', { name: side, exact: true }).click();
    await page.goto('http://127.0.0.1:' + port);
    await status('Your move');
    assert.equal(await page.title(), 'ACE - A Chess Engine');
    await page.getByRole('heading', { name: 'ACE - A Chess Engine' }).waitFor();
    assert.equal(page.workers().length, 1);
    assert.equal(await page.locator('.square').count(), 64);
    await square('e2').click();
    assert.equal(await page.locator('.target').count(), 2);
    await square('e4').click();
    await status('ACE is thinking');
    assert(await square('e4').isDisabled());
    await status('Your move');
    assert.equal(await page.locator('tbody td').nth(1).textContent(), 'e2e4');
    assert.match(await page.locator('tbody td').last().textContent(), /^[a-h][1-8][a-h][1-8]$/);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/desktop.png' });

    // The main thread must be able to reset while the worker is in search.
    await page.selectOption('select', '3000');
    await reset('Black');
    await status('ACE is thinking');
    const start = Date.now();
    await reset('White');
    await status('Your move');
    assert(Date.now() - start < 2000);
    await page.waitForTimeout(3100);
    assert.equal(await page.locator('tbody tr').count(), 0);
    assert.equal(await page.locator('.square').first().getAttribute('data-square'), 'a8');

    await page.setViewportSize({ width: 375, height: 812 });
    await page.selectOption('select', '100');
    await reset('Black');
    await status('Your move');
    assert.equal(await page.locator('.square').first().getAttribute('data-square'), 'h1');
    assert.equal(await page.locator('tbody tr').count(), 1);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/mobile.png', fullPage: true });
    await square('e7').click();
    await square('e5').click();
    await status('Your move');
    await page.locator('tbody tr').nth(1).waitFor();
    assert.equal(await page.locator('tbody tr').count(), 2);
    assert.deepEqual(errors, []);
    console.log('Worker, play as both colors, input lock, cancellation and mobile layout passed.');
} finally {
    await browser?.close();
    await server.dispose();
}

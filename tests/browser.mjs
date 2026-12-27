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
    const modules = new Set();
    page.on('response', response => {
        if (response.url().endsWith('.wasm') && response.ok()) modules.add(new URL(response.url()).pathname);
    });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.setDefaultTimeout(6000);
    const square = id => page.locator('[data-square="' + id + '"]');
    const status = text => page.getByRole('status').getByText(text).waitFor();
    const reset = side => page.getByRole('button', { name: side, exact: true }).click();
    const undo = page.getByRole('button', { name: 'Undo move' });
    const guide = page.getByRole('dialog', { name: 'Inside ACE V4.1', exact: true });
    const openGuide = async () => {
        await page.getByRole('button', { name: 'About ACE' }).click();
        await guide.waitFor();
        assert(await guide.evaluate(el => el.scrollWidth <= el.clientWidth));
    };
    await page.goto('http://127.0.0.1:' + port);
    await status('Your move');
    assert.equal(await page.title(), 'ACE - A Chess Engine');
    await page.getByRole('heading', { name: 'ACE - A Chess Engine' }).waitFor();
    assert.equal(page.workers().length, 1);
    assert.equal(await page.locator('.square').count(), 64);
    assert(await undo.isDisabled());
    await square('e2').click();
    assert.equal(await page.locator('.target').count(), 2);
    await square('e4').click();
    await status('ACE is thinking');
    assert(await square('e4').isDisabled());
    await status('Your move');
    assert.equal(await page.locator('tbody td').nth(1).textContent(), 'e2e4');
    assert.match(await page.locator('tbody td').last().textContent(), /^[a-h][1-8][a-h][1-8]$/);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/desktop.png' });

    await undo.click();
    await status('Your move');
    assert(await undo.isDisabled());
    assert.equal(await square('e2').getAttribute('aria-label'), 'e2, white pawn');
    assert.equal(await page.locator('tbody tr').count(), 0);

    assert.deepEqual([...modules], ['/ace.wasm']);
    const version = n => page.locator('.versions button').nth(n - 1);
    assert.equal(await version(4).getAttribute('aria-pressed'), 'true');
    assert.equal(await version(4).textContent(), 'V4.1≈2500');
    await openGuide();
    assert.match(await guide.locator('.edition').textContent(), /E447 · ≈2500 Elo/);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/guide.png' });
    await guide.getByText('Try promising moves first').click();
    await guide.getByText('killer heuristic').waitFor();
    await page.keyboard.press('Escape');
    assert(await guide.isHidden());

    // Each historical engine must actually load, play both colors and survive undo.
    await page.selectOption('select', '100');
    for (const n of [1, 2, 3]) {
        await version(n).click();
        await status('Your move');
        assert(modules.has('/ace-v' + n + '.wasm'));
        assert.equal(await version(n).getAttribute('aria-pressed'), 'true');
        await page.getByRole('button', { name: 'About ACE' }).click();
        await page.getByRole('dialog', { name: 'Inside ACE V' + n }).waitFor();
        await page.getByText('Playing a historical version').waitFor();
        await page.keyboard.press('Escape');
        await square('e2').click();
        await square('e4').click();
        await page.locator('tbody td:last-child').filter({ hasText: /^[a-h][1-8][a-h][1-8]$/ }).waitFor();
        await undo.click();
        await status('Your move');
        assert(await undo.isDisabled());
        await reset('Black');
        await status('Your move');
        assert.equal(await page.locator('tbody tr').count(), 1);
        assert.equal(await version(n).getAttribute('aria-pressed'), 'true');
        await reset('White');
        await status('Your move');
    }
    await square('e2').click();
    await square('e4').click();
    await status('Your move');
    const history = await page.locator('tbody').textContent();
    await version(4).click();
    await status('Your move');
    assert.equal(await page.locator('tbody').textContent(), history);
    assert.equal(await square('e4').getAttribute('aria-label'), 'e4, white pawn');
    await undo.click();
    await status('Your move');

    // The main thread must be able to reset while the worker is in search.
    await page.selectOption('select', '3000');
    await square('d2').click();
    await square('d4').click();
    await status('ACE is thinking');
    const undoStart = Date.now();
    await undo.click();
    await status('Your move');
    assert(Date.now() - undoStart < 2000);
    assert.equal(await page.locator('tbody tr').count(), 0);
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
    assert(await undo.isDisabled());
    await openGuide();
    await guide.getByText('How do 772 inputs become one score?').click();
    await guide.getByText(/49,737 weights/).scrollIntoViewIfNeeded();
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/model.png' });
    await guide.getByRole('button', { name: 'Close guide' }).click();
    assert(await guide.isHidden());
    const opening = await page.locator('tbody td').nth(1).textContent();
    await square('e7').click();
    await square('e5').click();
    await status('Your move');
    await page.locator('tbody tr').nth(1).waitFor();
    assert.equal(await page.locator('tbody tr').count(), 2);
    await undo.click();
    await status('Your move');
    assert.equal(await page.locator('tbody tr').count(), 1);
    assert.equal(await page.locator('tbody td').nth(1).textContent(), opening);
    assert.equal(await page.locator('tbody td').last().textContent(), '');
    assert(await undo.isDisabled());
    // Force only the opening reply ...e5. ACE must find the mate itself.
    await reset('White');
    await status('Your move');
    await page.evaluate(() => {
        const post = Worker.prototype.postMessage;
        Worker.prototype.postMessage = function (message, ...args) {
            if (message.type === 'search') {
                Worker.prototype.postMessage = post;
                message = { type: 'move', move: 'e7e5' };
            }
            return post.call(this, message, ...args);
        };
    });
    await square('f2').click();
    await square('f3').click();
    await page.getByText('e7e5').waitFor();
    const lose = async () => {
        await square('g2').click();
        await square('g4').click();
        await status('ACE wins · Checkmate');
        await page.getByText('Checkmate · 0–1').waitFor();
        await page.getByText('d8h4').waitFor();
    };
    await lose();
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '.tools/mate.png', fullPage: true });
    await page.getByRole('button', { name: 'View board' }).click();
    assert(await page.getByLabel('Game over').isHidden());
    assert(await square('e1').isDisabled());
    await undo.click();
    await status('Your move');
    assert.equal(await page.locator('tbody tr').count(), 1);
    await lose();
    await page.getByRole('button', { name: 'Play again' }).click();
    await status('Your move');
    assert.equal(await page.locator('tbody tr').count(), 0);
    assert.deepEqual(errors, []);
    console.log('All four WASM engines, switching, both colors, cancellation, undo, checkmate, rematch, guide and mobile layout passed.');
} finally {
    await browser?.close();
    await server.dispose();
}

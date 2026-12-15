import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test('les tableaux sont identifiés et les zones défilantes accessibles au clavier après redimensionnement', async ({ page }) => {
  for (const section of ['', 'api', 'compatibilite']) {
    await page.goto(pathToFileURL(resolve('dist/pages/formesquisse-builder', section, 'index.html')).href);
    const names = await page.getByRole('region').evaluateAll(items =>
      items.map(item => document.getElementById(item.getAttribute('aria-labelledby')!)?.textContent));
    expect(names.every(Boolean)).toBeTruthy();
    expect(new Set(names).size).toBe(names.length);

    const blocks = page.locator('.document pre, .table-scroll');
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      await expect.poll(() => blocks.evaluateAll(items => items.every(item =>
        (item.getAttribute('tabindex') === '0') === (item.scrollWidth > item.clientWidth)))).toBe(true);
      if (width === 390) {
        const code = page.locator('pre[tabindex="0"]').first();
        await code.focus();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => code.evaluate(item => item.scrollLeft)).toBeGreaterThan(0);
        await page.keyboard.press('ArrowLeft');
        await expect.poll(() => code.evaluate(item => item.scrollLeft)).toBe(0);
      }
    }
  }
});

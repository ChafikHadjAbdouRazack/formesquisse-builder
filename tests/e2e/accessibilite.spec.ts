import { expect, test } from '@playwright/test';

test('annonce l’insertion et les résultats, garde un focus visible en mode compact', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('formesquisse-builder/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Insérer à… Date').press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Page de destination')).toBeFocused();
  await dialog.getByRole('button', { name: 'Insérer', exact: true }).press('Enter');
  const card = page.locator('.fq-card-select[aria-pressed=true]');
  await expect(card).toBeFocused();
  await expect(card).toHaveAccessibleName(/.+/);
  await expect(page.getByRole('status').filter({ hasText: 'Ajout dans' })).toContainText('position 1');
  // Equivalent viewport for a 1440 × 1000 window at 200% browser zoom.
  await page.setViewportSize({ width: 720, height: 500 });
  // Wait for ResizeObserver to collapse the wide panel before opening it by keyboard.
  await expect(button('Propriétés')).toHaveAttribute('aria-expanded', 'false');
  await button('Propriétés').press('Enter');
  await expect(button('Fermer les propriétés')).toBeFocused();
  await page.keyboard.press('Tab');
  const search = page.getByRole('searchbox', { name: 'Rechercher une propriété' });
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS('outline-style', 'solid');
  const ratios = await search.evaluate(input => {
    const style = getComputedStyle(input);
    function luminance(color: string) {
      const [r, g, b] = color.match(/\d+/g)!.map(Number).map(value => value / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const background = luminance(style.backgroundColor);
    return [style.color, style.borderTopColor, style.outlineColor].map(color => {
      const foreground = luminance(color);
      return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05);
    });
  });
  expect(ratios[0]).toBeGreaterThanOrEqual(4.5);
  expect(Math.min(ratios[1], ratios[2])).toBeGreaterThanOrEqual(3);
  await search.pressSequentially('isRequired');
  await expect(page.getByRole('status').filter({ hasText: '1 résultat' })).toBeVisible();
  await page.keyboard.press('Enter');
  const required = page.getByRole('checkbox', { name: 'Réponse obligatoire', exact: true });
  await expect(required).toBeFocused();
  await expect(required).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator('.fq-editor').evaluate(root => root.getAnimations({ subtree: true }).length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(button('Propriétés')).toBeFocused();
});

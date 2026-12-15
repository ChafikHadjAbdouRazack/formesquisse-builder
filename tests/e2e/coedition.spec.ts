import { expect, test } from '@playwright/test';

test('reprend les deux brouillons, partage les déplacements et protège les modifications distantes', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  await page.getByRole('link', { name: 'Tester la coédition' }).click();
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const a = button(/^Aïcha/);
  const b = button(/^Benoît/);
  const label = page.getByRole('textbox', { name: 'Libellé', exact: true });
  const save = button('Enregistrer la révision partagée');
  const undo = page.getByRole('group', { name: 'Historique' }).getByRole('button', { name: 'Annuler' });

  await b.press('Enter');
  await expect(b).toBeFocused();
  await button('Adresse e-mail').click();
  await expect(b).toContainText('Sélection · courriel');
  await button('Déconnecter Benoît').press('Enter');
  await label.fill('Courriel professionnel');
  await expect(save).toBeDisabled();
  await a.press('Enter');
  await expect(b).toContainText('Hors ligne');
  await expect(b).toContainText('Sélection indisponible');
  await button('Nom complet').click();
  await label.fill('Nom et prénom');
  await expect(undo).toBeEnabled();
  await b.click();
  await button('Reconnecter Benoît').press('Enter');
  await expect(button('Nom et prénom')).toBeVisible();
  await button('Courriel professionnel').click();
  await button('Monter').press('Enter');
  await expect(a).toContainText('Rév. 3');
  await expect(b).toContainText('Rév. 3');
  await expect(page.getByRole('status').filter({ hasText: 'Révision partagée' })).toContainText('Aucune sauvegarde');
  await a.click();
  await expect(undo).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Lecture seule' }).check();
  await button('Nom et prénom').click();
  await expect(label).toBeDisabled();
  await expect(save).toBeDisabled();
  await b.click();
  await undo.press('Enter');
  await a.click();
  await expect(button(/^(Nom et prénom|Courriel professionnel)$/).first()).toHaveAccessibleName('Nom et prénom');
  await button('Courriel professionnel').click();
  await expect(label).toBeDisabled();
  await b.click();
  await button('Rétablir').click();
  await save.click();
  await page.reload();
  await button('Courriel professionnel').click();
  await expect(button('Monter')).toBeDisabled();
  await expect(button('Nom et prénom')).toBeVisible();
});

test('signale le libellé écarté à la reconnexion', async ({ page }) => {
  await page.goto('formesquisse-builder/?mode=coedition');
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const label = page.getByRole('textbox', { name: 'Libellé', exact: true });
  await button('Déconnecter Aïcha').click();
  await button('Nom complet').click();
  await label.fill('Nom local');
  await button(/^Benoît/).click();
  await button('Nom complet').click();
  await label.fill('Identité');
  await button(/^Aïcha/).click();
  await button('Reconnecter Aïcha').click();
  await expect(page.getByRole('alert')).toContainText('pages.0.elements.0.title');
  await expect(button('Identité')).toBeVisible();
  await expect(button('Annuler')).toBeDisabled();
});

test('synchronise deux profils avec le paquet installé et isole le second devis', async ({ browser, page }) => {
  const peer = await browser.newPage();
  const other = await browser.newPage();
  try {
    const writes: string[] = [];
    for (const client of [page, peer, other]) {
      client.on('request', request => {
        if (request.method() === 'POST') writes.push(new URL(request.url()).pathname);
      });
    }
    await Promise.all([
      page.goto('formesquisse-builder/?mode=coedition&devis=A'),
      peer.goto('exemple-react/?mode=coedition&devis=A'),
      other.goto('formesquisse-builder/?mode=coedition&devis=B&lang=en&dir=rtl'),
    ]);
    const label = { name: 'Libellé', exact: true };
    await expect(other.getByText('Connected · Revision 0')).toBeVisible();
    await peer.getByRole('button', { name: 'Adresse e-mail' }).click();
    const field = peer.getByRole('textbox', label);
    await field.focus();
    await page.getByRole('button', { name: 'Nom complet' }).click();
    await page.getByRole('textbox', label).fill('Nom et prénom');
    await expect(peer.getByRole('button', { name: 'Nom et prénom' })).toBeVisible();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('Adresse e-mail');
    await peer.getByRole('button', { name: 'Déconnecter' }).press('Enter');
    await page.getByRole('textbox', label).fill('Identité');
    await expect(page.getByText('Connecté · Révision 2')).toBeVisible();
    await expect(peer.getByRole('button', { name: 'Nom et prénom' })).toBeVisible();
    await field.fill('Courriel professionnel');
    await peer.getByRole('button', { name: 'Reconnecter' }).press('Enter');
    for (const client of [page, peer]) {
      await expect(client.getByText('Connecté · Révision 3')).toBeVisible();
      await expect(client.getByRole('button', { name: 'Identité' })).toBeVisible();
      await expect(client.getByRole('button', { name: 'Courriel professionnel' })).toBeVisible();
    }
    await expect(other.getByText('Connected · Revision 0')).toBeVisible();
    await expect(other.getByRole('button', { name: 'Nom complet' })).toBeVisible();
    expect(writes).toEqual(Array(3).fill('/api/devis/A'));
  } finally {
    await Promise.all([peer.close(), other.close()]);
  }
});

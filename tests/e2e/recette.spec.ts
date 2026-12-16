import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dragType, exportForm } from './parcours';

test('devis C · dépose une date, fusionne une aide hors ligne et rouvre la révision arbitrée', async ({ page, browser }, info) => {
  const peer = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const button = (client: Page, name: string) => client.getByRole('button', { name, exact: true });
  const title = (client: Page) => client.getByRole('textbox', { name: 'Libellé', exact: true });
  const help = (client: Page) => client.getByRole('textbox', { name: 'Texte d’aide', exact: true });
  const panel = (client: Page) => client.getByRole('group', { name: 'Projet', exact: true });
  const revision = (client: Page, n: number) => expect(client.getByText('Connecté · Révision ' + n, { exact: true })).toBeVisible();
  const description = 'Indiquez la date prévue du chantier';
  async function checkDate(client: Page, label: string) {
    await expect(client.locator('.fq-card-select .fq-question-title')).toHaveText([
      'Projet', label + ' *', 'Nom complet', 'Adresse e-mail',
    ]);
    await panel(client).getByRole('button', { name: label + ', obligatoire' }).click();
    await expect(help(client)).toHaveValue(description);
    await expect(client.getByLabel('Réponse obligatoire', { exact: true })).toBeChecked();
  }

  try {
    await page.goto('formesquisse-builder/?mode=coedition&devis=A');
    await page.getByRole('link', { name: 'Devis C avec panneau' }).click();
    await peer.goto('exemple-react/?mode=coedition&devis=C&auteur=benoit');
    await expect(page.getByText('Benoît', { exact: true })).toBeVisible();
    await revision(peer, 0);

    // Keep the drop zone outside the editor's auto-scroll margin.
    await panel(page).evaluate(element => element.scrollIntoView({ block: 'center' }));
    await dragType(page, 'Date', panel(page), 0.5, 0.5);
    await expect(panel(page)).toHaveAttribute('data-drop-target', 'true');
    await page.mouse.up();
    const initial = 'Nouvelle question de date';
    await expect(panel(peer).getByRole('button', { name: initial })).toBeVisible();
    const search = page.getByRole('searchbox', { name: 'Rechercher une propriété' });
    await search.fill('isRequired');
    await search.press('Enter');
    const required = page.getByLabel('Réponse obligatoire', { exact: true });
    await expect(required).toBeFocused();
    await required.press('Space');
    await revision(peer, 2);
    await panel(peer).getByRole('button', { name: initial + ', obligatoire' }).click();
    await button(peer, 'Déconnecter').click();
    await help(peer).fill(description);
    await expect(peer.getByText('Modifications en attente', { exact: true })).toBeVisible();
    await button(page, 'Projet, panneau').click();
    await button(page, 'Monter').press('Enter');
    await revision(page, 3);
    await button(peer, 'Reconnecter').click();
    for (const client of [page, peer]) {
      await revision(client, 4);
      await checkDate(client, initial);
    }

    await button(peer, 'Déconnecter').click();
    await title(peer).fill('Début des travaux');
    await title(page).fill('Date souhaitée');
    await revision(page, 5);
    await button(peer, 'Reconnecter').click();
    await expect(peer.locator('.conflict pre')).toHaveText(['"' + initial + '"', '"Début des travaux"', '"Date souhaitée"']);
    await expect(button(peer, 'Enregistrer la révision partagée')).toBeDisabled();
    await peer.screenshot({ path: info.outputPath('conflit.png') });
    await button(peer, 'Réappliquer ma proposition').press('Enter');
    for (const client of [page, peer]) {
      await revision(client, 6);
      await checkDate(client, 'Début des travaux');
      await expect(client.locator('.conflict')).toHaveCount(0);
    }
    await button(page, 'Enregistrer la révision partagée').click();
    const opened = page.waitForEvent('popup');
    await page.getByRole('link', { name: 'Recharger la révision enregistrée 6', exact: true }).click();
    const copy = await opened;
    await copy.reload();
    await checkDate(copy, 'Début des travaux');
    await expect(help(copy)).toBeDisabled();
    const { definition } = await exportForm(copy, info);
    expect(definition).toEqual({
      title: 'Demande de devis C',
      pages: [{ name: 'contact', elements: [
        { name: 'projet', title: 'Projet', type: 'panel', elements: [
          { type: 'text', inputType: 'date', name: expect.stringMatching(/^question_\d+$/),
            title: 'Début des travaux', isRequired: true, description },
        ] },
        { type: 'text', name: 'nom', title: 'Nom complet' },
        { type: 'text', name: 'courriel', title: 'Adresse e-mail' },
      ] }],
    });
  } finally {
    await peer.close();
  }
});

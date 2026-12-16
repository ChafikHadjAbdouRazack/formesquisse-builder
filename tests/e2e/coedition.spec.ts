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
  await button('Déconnecter Aïcha').press('Enter');
  await button('Nom complet').press('Enter');
  await label.fill('Nom local');
  await button(/^Benoît/).press('Enter');
  await button('Nom complet').press('Enter');
  await label.fill('Identité');
  await button(/^Aïcha/).press('Enter');
  await button('Reconnecter Aïcha').press('Enter');
  await expect(page.getByRole('alert')).toContainText('contact › nom › Libellé');
  await expect(page.locator('.conflict pre')).toHaveText(['"Nom complet"', '"Nom local"', '"Identité"']);
  const link = page.getByRole('link', { name: 'Récupérer une copie' });
  const copy = JSON.parse(decodeURIComponent((await link.getAttribute('href'))!.split(',')[1]));
  expect(copy.pages[0].elements[0].title).toBe('Nom local');
  expect(copy.structure).toBeUndefined();
  await expect(button('Identité')).toBeVisible();
  await expect(button('Annuler')).toBeDisabled();
  const lock = page.getByRole('checkbox', { name: 'Lecture seule' });
  await lock.check();
  await expect(button('Réappliquer ma proposition')).toBeDisabled();
  await lock.uncheck();
  await button(/^Benoît/).press('Enter');
  await button('Identité').press('Enter');
  await label.fill('Nouvelle identité');
  await button(/^Aïcha/).press('Enter');
  await button('Comparer à nouveau').press('Enter');
  await expect(page.locator('.conflict pre').last()).toHaveText('"Nouvelle identité"');
  await expect(button('Nouvelle identité')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 850 });
  await expect(page.locator('.conflict')).toBeInViewport();
  await button('Réappliquer ma proposition').press('Enter');
  await expect(page.locator('.conflict')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Proposition publiée.' })).toBeFocused();
  await button(/^Benoît/).press('Enter');
  await expect(button('Nom local')).toBeVisible();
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

    // Keep the same base revision while the two profiles edit independently.
    await peer.getByRole('button', { name: 'Déconnecter' }).click();
    await peer.getByRole('button', { name: 'Courriel professionnel', exact: true }).click();
    await peer.getByRole('textbox', { name: 'Texte d’aide' }).fill('Utilisez votre adresse de travail');
    await page.getByRole('button', { name: 'Courriel professionnel', exact: true }).click();
    await page.getByRole('button', { name: 'Monter', exact: true }).click();
    await expect(page.getByText('Connecté · Révision 4')).toBeVisible();
    await peer.getByRole('button', { name: 'Reconnecter' }).click();
    for (const client of [page, peer]) {
      await expect(client.getByText('Connecté · Révision 5')).toBeVisible();
      await client.getByRole('button', { name: 'Courriel professionnel', exact: true }).click();
      await expect(client.getByRole('button', { name: 'Monter', exact: true })).toBeDisabled();
      await expect(client.getByRole('textbox', { name: 'Texte d’aide' })).toHaveValue('Utilisez votre adresse de travail');
    }

    await peer.getByRole('button', { name: 'Déconnecter' }).click();
    for (const client of [peer, page]) {
      await client.getByRole('button', { name: 'Dupliquer', exact: true }).click();
    }
    await expect(page.getByText('Connecté · Révision 6')).toBeVisible();
    await peer.getByRole('button', { name: 'Reconnecter' }).click();
    for (const client of [page, peer]) {
      await expect(client.getByText('Connecté · Révision 7')).toBeVisible();
      await expect(client.getByRole('button', { name: 'Courriel professionnel (copie)', exact: true })).toHaveCount(2);
    }

    await page.getByText('Panneau', { exact: true }).first().click();
    await expect(peer.getByText('Connecté · Révision 8')).toBeVisible();
    await peer.getByRole('button', { name: 'Déconnecter' }).click();
    await peer.getByText('Nouveau panneau', { exact: true }).first().click();
    await peer.getByRole('textbox', { name: 'Titre du panneau' }).fill('Coordonnées locales');
    await page.getByRole('button', { name: 'Supprimer le panneau' }).click();
    await expect(page.getByText('Connecté · Révision 9')).toBeVisible();
    await peer.getByRole('button', { name: 'Reconnecter' }).click();
    await expect(peer.locator('.conflict')).toContainText('Coordonnées locales');
    await expect(page.getByText('Coordonnées locales')).toHaveCount(0);
    await peer.getByRole('button', { name: 'Restaurer cet élément' }).press('Enter');
    for (const client of [page, peer]) {
      await expect(client.getByText('Connecté · Révision 10')).toBeVisible();
      await expect(client.getByText('Coordonnées locales', { exact: true }).first()).toBeVisible();
    }
  } finally {
    await Promise.all([peer.close(), other.close()]);
  }
});

test('rejoint sur demande et refuse une écriture en transit après retrait des droits', async ({ page, browser }) => {
  const peer = await (await browser.newContext()).newPage();
  const second = await peer.context().newPage();
  const quote = '?mode=coedition&devis=B';
  const editor = 'exemple-react/' + quote + '&auteur=benoit';
  const field = peer.getByRole('textbox', { name: 'Libellé', exact: true });
  const lock = page.getByRole('checkbox', { name: 'Benoît en lecture seule' });
  try {
    await page.goto('formesquisse-builder/' + quote);
    await peer.goto(editor);
    await second.goto(editor + '&lang=en&dir=rtl');
    const tabs = page.locator('.coedit-person').filter({ hasText: 'Benoît' });
    await expect(tabs).toHaveCount(2);
    expect(new Set(await tabs.allTextContents()).size).toBe(2);
    await expect(second.getByText('Benoît (you)')).toBeVisible();
    await second.close();
    await expect(tabs).toHaveCount(1);

    await peer.getByRole('button', { name: 'Adresse e-mail' }).click();
    await field.focus();
    await page.getByRole('button', { name: 'Nom complet' }).click();
    const join = peer.getByRole('button', { name: 'Rejoindre nom' });
    await expect(join).toBeVisible();
    await expect(field).toBeFocused();
    await join.press('Enter');
    await expect(peer.getByRole('button', { name: 'Nom complet', exact: true })).toBeFocused();
    await expect(field).toHaveValue('Nom complet');

    const gate = Promise.withResolvers<void>();
    await peer.route('**/api/devis/B', async route => {
      if (route.request().method() === 'POST') await gate.promise;
      await route.continue();
    });
    const post = peer.waitForRequest(request => request.method() === 'POST');
    await field.fill('Proposition de Benoît');
    await post;
    await lock.click();
    await expect(lock).toBeChecked();
    await expect(field).toBeDisabled();
    gate.resolve();
    await expect(peer.getByLabel('Brouillon refusé')).toHaveValue(/Proposition de Benoît/);
    await expect(field).toHaveValue('Nom complet');
    await page.getByRole('textbox', { name: 'Libellé', exact: true }).fill('Nom partagé');
    await expect(field).toHaveValue('Nom partagé');
    await expect(field).toBeDisabled();
    await lock.click();
    await expect(lock).not.toBeChecked();
    await expect(field).toBeEnabled();
    await expect(peer.getByText('Connecté · Révision 1')).toBeVisible();
    await peer.route('**/api/devis/B', route => route.request().method() === 'PUT'
      ? route.fulfill({ json: true }) : route.fallback());
    await expect(tabs).toHaveCount(0, { timeout: 11000 });
    await expect(peer.getByText(/Connexion interrompue/)).toBeVisible();
  } finally {
    await peer.context().close();
  }
});

test('retrouve la saisie dans le même onglet et rejoue un accusé perdu une seule fois', async ({ page, browser }) => {
  const peer = await browser.newPage();
  const quote = 'formesquisse-builder/?mode=coedition&devis=B';
  const resume = quote + '&reprise=1';
  const label = { name: 'Libellé', exact: true };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  try {
    await page.goto(resume);
    await expect(page.getByText('Synchronisé', { exact: true })).toBeVisible();
    const first = await page.locator('.coedit-row [role=status]').first().innerText();
    const revision = Number(first.split(' ').at(-1));
    await button('Déconnecter').click();
    await button('Adresse e-mail').click();
    await page.getByRole('textbox', label).fill('Saisie locale');
    await expect(page.getByText('Modifications en attente')).toBeVisible();
    await page.goto(resume + '&auteur=benoit');
    await expect(button('Adresse e-mail')).toBeVisible();
    await expect(button('Saisie locale')).toHaveCount(0);
    await page.goto(resume);
    await page.reload();
    await expect(button('Saisie locale')).toBeVisible();
    await expect(page.getByText(/Hors ligne · Révision/)).toBeVisible();
    await peer.goto(quote + '&auteur=benoit');
    await expect(peer.getByText(/Sans reprise/)).toBeVisible();
    await peer.getByRole('button', { name: /^(Nom partagé|Nom complet)$/ }).click();
    await peer.getByRole('textbox', label).fill('Modification distante');
    await expect(peer.getByText('Connecté · Révision ' + (revision + 1))).toBeVisible();

    const writes: unknown[] = [];
    await page.route('**/api/devis/B', async route => {
      if (route.request().method() !== 'POST') return route.continue();
      writes.push(route.request().postDataJSON());
      if (writes.length > 1) return route.continue();
      await route.fetch();
      await route.abort();
    });
    await button('Reconnecter').click();
    await expect(page.getByText('Échec de synchronisation')).toBeVisible();
    await page.reload();
    await button('Reconnecter').click();
    await expect(page.getByText('Connecté · Révision ' + (revision + 2))).toBeVisible();
    await expect(button('Modification distante')).toBeVisible();
    await expect(peer.getByRole('button', { name: 'Saisie locale' })).toBeVisible();
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
    await expect(page.getByText('Reprise activée')).toBeVisible();
  } finally {
    await peer.close();
  }
});

test('annule son déplacement, protège la saisie distante et relit la révision confirmée', async ({ page, browser }) => {
  const peer = await browser.newPage();
  const quote = '?mode=coedition&devis=B';
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const help = { name: 'Texte d’aide', exact: true };
  const gate = Promise.withResolvers<void>();
  try {
    const initial = await (await page.request.get('/api/devis/B')).json();
    const title = initial.document.pages[0].elements[1].title;
    await page.goto('formesquisse-builder/' + quote);
    await peer.goto('exemple-react/' + quote + '&auteur=benoit');
    await button(title).click();
    await button('Monter').click();
    await expect(peer.getByText('Connecté · Révision ' + (initial.revision + 1))).toBeVisible();
    await peer.getByRole('button', { name: title, exact: true }).click();
    await peer.getByRole('textbox', help).fill('Aide de Benoît');
    await expect(page.getByRole('textbox', help)).toHaveValue('Aide de Benoît');
    await button('Annuler').press('Enter');
    await expect(button('Monter')).toBeEnabled();
    await expect(page.getByRole('textbox', help)).toHaveValue('Aide de Benoît');
    const saved = initial.revision + 3;
    await expect(peer.getByText('Connecté · Révision ' + saved)).toBeVisible();
    const written = Promise.withResolvers<void>();
    await page.route('**/api/devis/B/saved/*', async route => {
      const response = await route.fetch();
      written.resolve();
      await gate.promise;
      await route.fulfill({ response });
    });
    await button('Enregistrer la révision partagée').click();
    await written.promise;
    await button('Rétablir').click();
    await expect(button('Monter')).toBeDisabled();
    await expect(page.getByText('Connecté · Révision ' + (saved + 1))).toBeVisible();
    gate.resolve();
    const link = page.getByRole('link', { name: 'Recharger la révision enregistrée ' + saved });
    await expect(link).toBeVisible();
    await expect(page.getByText('Enregistré', { exact: true })).toHaveCount(0);
    const opened = page.waitForEvent('popup');
    await link.click();
    const copy = await opened;
    await copy.reload();
    await copy.getByRole('button', { name: title, exact: true }).click();
    await expect(copy.getByRole('textbox', help)).toHaveValue('Aide de Benoît');
    await expect(copy.getByRole('textbox', help)).toBeDisabled();
    const first = initial.document.pages[0].elements[0].title;
    await expect(copy.getByRole('button', { name: first, exact: true })
      .or(copy.getByRole('button', { name: title, exact: true })).first()).toHaveAccessibleName(first);
    await copy.close();
    await page.getByRole('textbox', help).fill('Aide locale');
    await expect(peer.getByRole('textbox', help)).toHaveValue('Aide locale');
    await peer.getByRole('textbox', help).fill('Dernière saisie');
    await expect(page.getByRole('textbox', help)).toHaveValue('Dernière saisie');
    await button('Annuler').click();
    await expect(page.getByText(/Action impossible/)).toBeVisible();
    await expect(page.getByRole('textbox', help)).toHaveValue('Dernière saisie');
    await button('Dupliquer').click();
    await expect(button(title + ' (copie)')).toBeVisible();
    await button('Annuler').click();
    await expect(button(title + ' (copie)')).toHaveCount(0);
    await expect(page.getByText(/Sélection supprimée/)).toBeVisible();
    await button('Rejoindre la page').click();
    await expect(page.getByText(/Sélection supprimée/)).toHaveCount(0);
  } finally {
    gate.resolve();
    await peer.close();
  }
});

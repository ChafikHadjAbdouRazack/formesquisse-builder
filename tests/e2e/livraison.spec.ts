import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';

const demo = 'formesquisse-builder/';

async function addQuestion(page: Page, type: string, label: string) {
  await page.getByRole('complementary', { name: 'Types de questions' }).getByText(type, { exact: true }).click();
  await page.getByLabel('Libellé', { exact: true }).fill(label);
}

async function exportForm(page: Page, testInfo: TestInfo) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le JSON' }).click();
  const download = await downloading;
  const path = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return { path, definition: JSON.parse(await readFile(path, 'utf8')) };
}

async function confirmImport(page: Page, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer le JSON' }).click();
  await (await chooser).setFiles(path);
  const confirmation = page.getByRole('dialog', { name: 'Remplacer le brouillon par ce formulaire ?' });
  await confirmation.getByRole('button', { name: 'Remplacer le brouillon' }).click();
}

test('organise la palette hôte et conserve ses types SurveyJS après réimport', async ({ page }, testInfo) => {
  await page.goto('exemple-react/');
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  const preset = page.getByRole('checkbox', { name: 'Utiliser la palette personnalisée' });
  const specialized = palette.getByRole('button', { name: 'Courriel professionnel', exact: true });
  const composite = palette.getByRole('button', { name: 'Coordonnées complètes', exact: true });

  await expect(specialized).toHaveCount(0);
  await preset.check();
  await expect(palette.getByRole('heading', { level: 3 })).toHaveText(['Contact', 'Champs courants']);
  await expect(palette.getByRole('button', { name: /Confirmation Oui\/Non|Réponse courte/ }))
    .toHaveText([/Confirmation Oui\/Non/, /Réponse courte/]);
  await expect(palette.getByRole('button', { name: /Curseur/ })).toBeVisible();
  const description = palette.getByText('Une réponse libre sur une ligne', { exact: true });
  await expect(description).toBeVisible();
  await page.getByRole('checkbox', { name: 'Palette compacte' }).check();
  await expect(description).toBeHidden();

  await expect(composite).toBeHidden();
  await palette.getByText('Modèles de contact', { exact: true }).press('Enter');
  await expect(composite).toBeVisible();
  await specialized.press('Enter');
  await composite.press('Enter');
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).press('Enter');
  await expect(page.getByRole('button', { name: /Vos coordonnées/ })).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).press('Enter');

  const { path, definition } = await exportForm(page, testInfo);
  const fixture = JSON.parse(await readFile('docs/exemples/palette-personnalisee.json', 'utf8'));
  expect(definition.pages[0].elements).toEqual(fixture.pages[0].elements.map(({ name, ...element }) => ({
    ...element, name: expect.stringMatching(/^question_\d+$/),
  })));
  expect(new Set(definition.pages[0].elements.map(({ name }) => name)).size).toBe(2);
  expect(definition).not.toHaveProperty('palette');
  await page.screenshot({ path: testInfo.outputPath('pr-48-palette-personnalisee.png') });

  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  async function verifyFields(container: Locator) {
    const email = container.getByPlaceholder('prenom@exemple.bj');
    await expect(email).toHaveAttribute('type', 'email');
    await email.fill('lea@exemple.bj');
    await container.getByRole('textbox', { name: /Nom du contact/ }).fill('Léa');
    await container.getByRole('textbox', { name: /Téléphone du contact/ }).fill('0123456789');
  }

  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await verifyFields(preview);
  await preview.screenshot({ path: testInfo.outputPath('pr-48-types-personnalises-apercu.png') });
  await page.keyboard.press('Escape');
  await confirmImport(page, path);
  expect((await exportForm(page, testInfo)).definition).toEqual(definition);

  await page.getByRole('checkbox', { name: 'Lecture seule' }).check();
  await expect(composite).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Limiter l’éditeur' }).check();
  await expect(palette.getByRole('heading', { name: 'Contact', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Tester le stockage des pièces en mode public' }).click();
  await verifyFields(page.locator('main'));
});

test('édite les propriétés de l’hôte et retrouve leurs valeurs après historique et réimport', async ({ page }, testInfo) => {
  await page.goto('exemple-react/');
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const history = page.getByRole('group', { name: 'Historique' });
  const channel = properties.getByRole('combobox', { name: 'Canal de suivi' });
  const addComposite = palette.getByRole('button', { name: 'Coordonnées complètes', exact: true });
  await page.getByRole('checkbox', { name: 'Utiliser la palette personnalisée' }).check();
  await confirmImport(page, 'docs/exemples/proprietes-supplementaires.json');

  await properties.getByLabel('Code de traitement').fill('QUALIFICATION');
  await page.getByRole('tab', { name: 'Réglages' }).click();
  const service = page.getByRole('textbox', { name: 'Service de référence' });
  await expect(service).toHaveValue('Devis');
  await service.fill('Relations clients');
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await palette.getByText('Modèles de contact', { exact: true }).press('Enter');
  await addComposite.press('Enter');
  await expect(properties.locator('legend').filter({ hasText: /Suivi du contact|Classement/ }))
    .toHaveText(['Suivi du contact', 'Classement']);
  await expect(properties.getByRole('group', { name: 'Suivi du contact' }).locator('label'))
    .toHaveText(['Canal de suivi', 'Code interne']);
  await expect(channel).toHaveAccessibleDescription('Choisissez le canal utilisé pour traiter ce contact.');
  await channel.focus();
  await page.keyboard.press('Tab');
  await expect(properties.getByLabel('Code interne')).toBeFocused();
  await channel.selectOption('courriel');
  await channel.selectOption('telephone');
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(channel).toHaveValue('courriel');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(channel).toHaveValue('telephone');
  await properties.getByLabel('Code interne').fill('REL-01');
  await properties.getByLabel('Dossier interne').fill('Contacts');
  await properties.getByRole('group', { name: 'Suivi du contact' }).scrollIntoViewIfNeeded();
  await properties.screenshot({ path: testInfo.outputPath('pr-49-proprietes-personnalisees.png') });

  const { path, definition } = await exportForm(page, testInfo);
  expect(definition.referenceExterne).toEqual({ version: 2, service: 'Relations clients' });
  expect(definition.pages[0].codeTraitement).toBe('QUALIFICATION');
  expect(definition.pages[0].elements).toContainEqual(expect.objectContaining({
    type: 'formesquisse-coordonnees', canalDeSuivi: 'telephone', codeInterne: 'REL-01', dossierInterne: 'Contacts',
  }));
  expect(definition).not.toHaveProperty('propertyGroups');
  await confirmImport(page, path);
  await page.getByRole('button', { name: /Vos coordonnées/ }).click();
  await expect(channel).toHaveValue('telephone');
  await expect(properties.getByLabel('Code interne')).toHaveValue('REL-01');
  await expect(properties.getByLabel('Dossier interne')).toHaveValue('Contacts');
  await page.getByRole('checkbox', { name: 'Lecture seule' }).check();
  await expect(channel).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Lecture seule' }).uncheck();
  await channel.selectOption('');
  const cleared = (await exportForm(page, testInfo)).definition.pages[0].elements;
  expect(cleared.find(({ type }) => type === 'formesquisse-coordonnees')).not.toHaveProperty('canalDeSuivi');

  await page.getByRole('button', { name: /Nom complet/ }).click();
  await expect(channel).toHaveCount(0);
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await expect(service).toHaveValue('Relations clients');
});

test('ajoute et règle les sept types natifs puis rejoue le formulaire réimporté', async ({ page }, testInfo) => {
  page.setDefaultTimeout(5000);
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const image = JSON.parse(await readFile('docs/exemples/parite-creator-types.json', 'utf8'))
    .pages[0].elements.find(({ type }) => type === 'image').imageLink;
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/parite-creator-types.json');

  await addQuestion(page, 'Oui / Non', 'Accès à la régie');
  await properties.getByLabel('Libellé pour Oui').fill('Accès autorisé');
  await properties.getByLabel('Affichage du Oui / Non').selectOption('radio');
  const booleanName = await properties.getByLabel('Nom technique').inputValue();

  await addQuestion(page, 'Liste multisélection', 'Accessoires');
  await properties.getByLabel('Nombre maximal de choix').fill('1');
  const tagboxName = await properties.getByLabel('Nom technique').inputValue();

  await addQuestion(page, 'Curseur', 'Nombre d’heures');
  const sliderName = await properties.getByLabel('Nom technique').inputValue();
  await properties.getByLabel('Minimum du curseur').fill('2');
  await properties.getByLabel('Maximum du curseur').fill('1');
  await expect(properties.getByRole('button', { name: 'Appliquer les bornes du curseur' })).toBeDisabled();
  await properties.getByLabel('Maximum du curseur').fill('8');
  await properties.getByLabel('Pas du curseur').fill('2');
  await properties.getByRole('button', { name: 'Appliquer les bornes du curseur' }).click();

  await addQuestion(page, 'Expression', 'Estimation de la régie');
  await properties.getByLabel('Expression du résultat', { exact: true }).fill('{' + sliderName + '} * 25');
  await properties.getByRole('button', { name: 'Appliquer · Expression du résultat' }).click();
  await properties.getByLabel('Format du résultat').selectOption('currency');
  await properties.getByLabel('Code de la devise').fill('EUR');
  const expressionName = await properties.getByLabel('Nom technique').inputValue();

  await palette.getByRole('button', { name: /Bloc HTML/ }).press('Enter');
  await properties.getByRole('textbox', { name: 'Contenu HTML', exact: true }).fill(
    '<p><strong>Consigne de la régie</strong></p><script type="application/json" data-bloc-test>{}</script>',
  );
  const htmlName = await properties.getByLabel('Nom technique').inputValue();

  await palette.getByText('Image statique', { exact: true }).click();
  await properties.getByLabel('Adresse de l’image').fill(image);
  await properties.getByLabel('Texte alternatif').fill('Repère de la régie');
  await properties.getByLabel('Largeur de l’image').fill('32');
  const imageName = await properties.getByLabel('Nom technique').inputValue();

  await page.getByRole('button', { name: 'Inventaire du matériel', exact: true }).click();
  await palette.getByText('Filtre d’enregistrements', { exact: true }).click();
  await properties.getByLabel('Libellé', { exact: true }).fill('Recherche de matériel');
  await properties.getByLabel('Élément à filtrer').selectOption('stock');
  await properties.getByLabel('Texte indicatif de la recherche').fill('Trouver du matériel');
  await properties.getByLabel('Champs de recherche (séparés par des virgules)').fill('materiel');
  await properties.getByRole('button', { name: 'Appliquer les champs de recherche' }).click();
  const filterName = await properties.getByLabel('Nom technique').inputValue();
  await properties.getByRole('group', { name: 'Filtre d’enregistrements' }).screenshot({
    path: testInfo.outputPath('types-natifs-proprietes.png'),
  });

  async function verify(capture = false) {
    await page.getByRole('button', { name: 'Inventaire du matériel', exact: true }).click();
    const selectedCard = page.getByRole('button', { name: 'Recherche de matériel', exact: true });
    await selectedCard.click();
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const previewPage = preview.getByLabel('Page de l’aperçu');
    await previewPage.selectOption({ label: 'Réservation' });
    await preview.getByText('Accès autorisé', { exact: true }).click();
    const choices = preview.locator('[data-name="' + tagboxName + '"]');
    const choiceInput = choices.getByRole('combobox');
    await choiceInput.scrollIntoViewIfNeeded();
    await choiceInput.focus();
    await choiceInput.press('ArrowDown');
    await expect(choiceInput).toHaveAttribute('aria-expanded', 'true');
    await expect(choiceInput).toHaveAttribute('aria-activedescendant', /option_1$/);
    await choiceInput.press('Enter');

    const slider = preview.locator('[data-name="' + sliderName + '"]').getByRole('slider');
    await slider.press('Home');
    await slider.press('ArrowRight');
    await expect(preview.locator('[data-name="' + expressionName + '"]')).toContainText(/100.*€/);
    await expect(preview.getByText('Consigne de la régie')).toBeVisible();
    await expect(preview.locator('[data-bloc-test]')).toHaveCount(0);
    await expect(preview.getByRole('img', { name: 'Repère de la régie' })).toBeVisible();
    await preview.getByRole('button', { name: 'Réponses de test' }).click();
    const responses = preview.locator('pre');
    await expect(responses).toContainText('"' + booleanName + '": true');
    await expect(responses).toContainText('"' + tagboxName + '": [');
    await expect(responses).toContainText('"option_1"');
    await expect(responses).toContainText('"' + sliderName + '": 4');
    await expect(responses).toContainText('"' + expressionName + '": 100');
    for (const name of [htmlName, imageName, filterName]) await expect(responses).not.toContainText('"' + name + '":');

    await previewPage.selectOption({ label: 'Inventaire du matériel' });
    const search = preview.getByPlaceholder('Trouver du matériel');
    await search.fill('Microphone');
    const stock = preview.locator('[data-name="stock"]');
    await expect(stock.getByRole('textbox').first()).toHaveValue('Microphone');
    await expect(stock.getByRole('textbox')).toHaveCount(1);
    if (capture) {
      await preview.getByRole('button', { name: 'Réponses de test' }).click();
      await preview.screenshot({ path: testInfo.outputPath('types-natifs-apercu.png') });
    }
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).press('Enter');
    await expect(preview).toBeHidden();
    await expect(selectedCard).toBeFocused();
  }

  await verify(true);
  const exported = await exportForm(page, testInfo);
  const elements = exported.definition.pages.flatMap((page) => page.elements);
  expect(elements.find(({ name }) => name === booleanName)).toMatchObject({ type: 'boolean', labelTrue: 'Accès autorisé' });
  expect(elements.find(({ name }) => name === tagboxName)).toMatchObject({ type: 'tagbox', maxSelectedChoices: 1 });
  expect(elements.find(({ name }) => name === sliderName)).toMatchObject({ type: 'slider', min: 2, max: 8, step: 2 });
  expect(elements.find(({ name }) => name === expressionName)).toMatchObject({ type: 'expression', currency: 'EUR' });
  expect(elements.find(({ name }) => name === htmlName).html).toContain('data-bloc-test');
  expect(elements.find(({ name }) => name === imageName)).toMatchObject({ type: 'image', imageLink: image });
  expect(elements.find(({ name }) => name === filterName)).toMatchObject({ type: 'filter', targetQuestion: 'stock', searchFields: ['materiel'] });
  await confirmImport(page, exported.path);
  await page.reload();
  await verify();
});

test('configure les choix locaux, dépendants et distants puis les réimporte', async ({ page }, testInfo) => {
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await page.route('**/api/salles-test*', async (route) => {
    const response = new URL(route.request().url()).searchParams.get('reponse');
    if (response === 'echec') {
      await route.fulfill({ status: 503, body: 'Service indisponible' });
    } else {
      await route.fulfill({ json: { salles: response === 'vide' ? [] : [{ id: 's1', nom: 'Salle bleue' }] } });
    }
  });

  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/options-de-choix.json');
  await page.getByRole('button', { name: 'Équipements souhaités', exact: true }).click();
  await properties.getByLabel('Ordre des choix').selectOption('asc');
  await properties.getByLabel('Aucune de ces réponses', { exact: true }).check();
  await properties.getByLabel('Libellé · Aucune de ces réponses').fill('Sans équipement');
  await properties.getByText('Réglages de l’option 1', { exact: true }).focus();
  await page.keyboard.press('Enter');
  const value = properties.getByLabel('Valeur technique 1');
  await value.fill('adaptateur');
  await expect(properties.getByText('Cette valeur est déjà utilisée par une autre option.')).toBeVisible();
  await value.fill('micro-sans-fil');
  await properties.getByRole('button', { name: 'Appliquer la valeur 1' }).click();
  await page.getByRole('dialog', { name: 'Modifier la valeur de l’option « Microphone » ?' })
    .getByRole('button', { name: 'Modifier la valeur', exact: true }).click();
  await expect(value).toBeFocused();
  await properties.getByLabel('Afficher l’option 1 si', { exact: true }).fill('{places} >= 2');
  await properties.getByRole('button', { name: 'Appliquer · Afficher l’option 1 si' }).click();
  await properties.getByText('Réglages de l’option 3', { exact: true }).click();
  await properties.getByLabel('Activer l’option 3 si', { exact: true }).fill('{places} >= 3');
  await properties.getByRole('button', { name: 'Appliquer · Activer l’option 3 si' }).click();

  await page.getByRole('button', { name: 'Équipement prioritaire', exact: true }).click();
  await properties.getByLabel('Source des choix').selectOption('question:equipements');
  await properties.getByLabel('Choix à reprendre').selectOption('selected');
  await page.getByRole('button', { name: 'Équipements souhaités', exact: true }).click();
  await expect(properties.getByLabel('Source des choix').locator('option[value="question:priorite"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Salle', exact: true }).click();
  await properties.getByLabel('Source des choix').selectOption('api');
  const url = properties.getByLabel('URL de l’API');
  await url.fill('/api/salles-test');
  await properties.getByLabel('Chemin du tableau').fill('salles');
  await properties.getByLabel('Champ de la valeur').fill('id');
  await properties.getByLabel('Champ du libellé').fill('nom');
  await properties.getByLabel('Accepter une liste vide').check();
  await properties.getByRole('group', { name: 'Source des options' }).screenshot({
    path: testInfo.outputPath('options-de-choix-api.png'),
  });

  async function openPreview(response = '') {
    const loaded = page.waitForResponse((request) => request.url().includes('/api/salles-test' + response));
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
    return loaded;
  }

  async function verifyChoices(capture = false) {
    expect((await openPreview()).status()).toBe(200);
    const equipment = preview.locator('[data-name="equipements"]');
    const priority = preview.locator('[data-name="priorite"]');
    await expect(equipment.getByText('Microphone')).toHaveCount(0);
    await expect(equipment.getByText('Sans équipement')).toBeVisible();
    const places = preview.getByRole('spinbutton', { name: 'Nombre de places' });
    await places.fill('2');
    await places.press('Tab');
    await expect(equipment.getByRole('checkbox').first()).toHaveAccessibleName('Adaptateur');
    await expect(equipment.getByRole('checkbox', { name: 'Projecteur' })).toBeDisabled();
    await equipment.getByText('Microphone').click();
    await expect(preview.getByRole('textbox', { name: 'Usage du microphone' })).toBeVisible();
    await priority.getByText('Microphone').click();
    await equipment.getByText('Adaptateur').click();
    await expect(priority.getByText('Adaptateur')).toBeVisible();
    await priority.getByText('Adaptateur').click();
    await equipment.getByText('Adaptateur').click();
    await expect(priority.getByText('Adaptateur')).toHaveCount(0);
    await priority.getByText('Microphone').click();

    await preview.locator('[data-name="salle"]').getByText('Salle bleue', { exact: true }).click();
    await preview.getByRole('button', { name: 'Réponses de test' }).click();
    await expect(preview.locator('pre')).toContainText('"priorite": "micro-sans-fil"');
    await expect(preview.locator('pre')).toContainText('"salle": "s1"');
    if (capture) {
      await equipment.evaluate((question) => question.scrollIntoView({ block: 'start' }));
      await preview.screenshot({ animations: 'disabled', path: testInfo.outputPath('options-de-choix-apercu.png') });
    }
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  }

  await verifyChoices(true);
  for (const [mode, status] of [['vide', 200], ['echec', 503]] as const) {
    const query = '?reponse=' + mode;
    await url.fill('/api/salles-test' + query);
    expect((await openPreview(query)).status()).toBe(status);
    await expect(preview.locator('[data-name="salle"] [role="alert"]')).toHaveCount(mode === 'echec' ? 1 : 0);
    await expect(preview.getByText('Salle bleue')).toHaveCount(0);
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  }

  await url.fill('/api/salles-test?reponse=reimport');
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition.elements.find(({ name }) => name === 'equipements')).toMatchObject({
    choicesOrder: 'asc', showNoneItem: true,
    choices: [{ value: 'micro-sans-fil', text: 'Microphone', visibleIf: '{places} >= 2' },
      { value: 'adaptateur' }, { value: 'projecteur', enableIf: '{places} >= 3' }],
  });
  expect(definition.elements.find(({ name }) => name === 'priorite')).toMatchObject({
    choicesFromQuestion: 'equipements', choicesFromQuestionMode: 'selected',
  });
  expect(definition.elements.find(({ name }) => name === 'salle').choicesByUrl).toEqual({
    url: '/api/salles-test?reponse=reimport', path: 'salles', valueName: 'id', titleName: 'nom', allowEmptyResponse: true,
  });
  expect(definition.elements[4].visibleIf).toBe("{equipements} contains 'micro-sans-fil'");
  await confirmImport(page, path);
  await verifyChoices();
});

test('règle une saisie masquée et des bornes calculées avant et après réimport', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/parametres-saisies.json';
  const source = JSON.parse(await readFile(fixture, 'utf8'));
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });

  async function verifyPreview(capture = false) {
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const reference = preview.locator('[data-name="reference"] input');
    const capacity = preview.getByRole('spinbutton', { name: 'Capacité de la salle' });
    const places = preview.getByRole('spinbutton', { name: 'Nombre de places' });
    const arrival = preview.locator('[data-name="arrivee"] input');
    const complete = preview.getByRole('button', { name: 'Terminer' });
    await expect(reference).toHaveValue('RS-012');
    await expect(reference).toHaveAttribute('placeholder', 'RS-000');
    await expect(preview.getByRole('spinbutton', { name: 'Places suggérées' })).toHaveValue('2');
    await expect(places).toHaveAttribute('max', '4');
    await expect(arrival).toHaveAttribute('min', '2027-01-10');
    await expect(preview.getByRole('textbox', { name: 'Courriel de contact' })).toHaveAttribute('type', 'email');
    await expect(preview.getByRole('textbox', { name: 'Remarques' })).toHaveAttribute('placeholder', 'Avez-vous une demande ?');
    if (capture) await preview.screenshot({ path: testInfo.outputPath('parametres-saisies-apercu.png') });

    await reference.press('Home');
    await reference.press('Shift+End');
    await reference.pressSequentially('x34');
    await places.fill('5');
    await places.press('Tab');
    await arrival.fill('2027-01-09');
    await complete.click();
    await expect(preview.getByText('Choisissez un nombre de places adapté à la capacité.')).toBeVisible();
    await expect(reference).toHaveValue('RS-34_');
    expect(await arrival.evaluate((input: HTMLInputElement) => input.validity.rangeUnderflow)).toBe(true);

    await reference.pressSequentially('5');
    await expect(reference).toHaveValue('RS-345');
    await capacity.fill('10');
    await capacity.press('Tab');
    await expect(places).toHaveAttribute('max', '10');
    await places.clear();
    await places.press('Tab');
    await places.fill('5');
    await places.press('Tab');
    await expect(places).toHaveValue('5');
    await arrival.fill('2027-01-11');
    await complete.click();
    await preview.getByRole('button', { name: 'Réponses de test' }).click();
    await expect(preview.locator('pre')).toContainText('"reference": "RS-345"');
    await expect(preview.locator('pre')).toContainText('"places": 5');
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  }

  await page.goto(demo);
  await confirmImport(page, fixture);
  await page.getByRole('button', { name: 'Référence du dossier, obligatoire' }).click();
  await properties.getByLabel('Texte indicatif', { exact: true }).fill('RS-000');
  await properties.getByLabel('Type de masque').selectOption('pattern');
  await properties.getByLabel('Motif', { exact: true }).fill('RS-999');
  await properties.getByLabel('Enregistrer la réponse avec le masque').check();
  await properties.getByLabel('Valeur initiale', { exact: true }).fill('RS-012');
  await properties.getByRole('group', { name: 'Paramètres de saisie' }).screenshot({
    path: testInfo.outputPath('parametres-saisies-proprietes.png'),
  });
  await page.getByRole('button', { name: 'Courriel de contact', exact: true }).click();
  await properties.getByLabel('Format de saisie').selectOption('email');
  await page.getByRole('button', { name: 'Date d’arrivée', exact: true }).click();
  await properties.getByLabel('Insérer une référence · Minimum calculé').selectOption('ouverture');
  await properties.getByRole('button', { name: 'Appliquer · Minimum calculé' }).click();

  await page.getByRole('button', { name: 'Places suggérées', exact: true }).click();
  await properties.getByLabel('Valeur initiale calculée', { exact: true }).fill('{capacite} / 2');
  await properties.getByRole('button', { name: 'Appliquer · Valeur initiale calculée' }).click();
  await page.getByRole('button', { name: 'Nombre de places', exact: true }).click();
  await properties.getByText('Validations avancées', { exact: true }).click();
  const applyMaximum = properties.getByRole('button', { name: 'Appliquer · Maximum calculé' });
  await properties.getByLabel('Maximum calculé', { exact: true }).fill('{capacite} +');
  await expect(applyMaximum).toBeDisabled();
  await expect(properties.getByText('Saisissez une expression SurveyJS valide.')).toBeVisible();
  await properties.getByRole('textbox', { name: 'Maximum calculé', exact: true }).clear();
  await properties.getByLabel('Insérer une référence · Maximum calculé').selectOption('capacite');
  await applyMaximum.click();
  await expect(properties.getByLabel('Maximum', { exact: true })).toHaveAttribute('readonly', '');
  await properties.getByLabel('Message au-dessus du maximum').fill('Choisissez un nombre de places adapté à la capacité.');
  await verifyPreview(true);

  const [reference, capacity, suggestion, places, opening, arrival, contact, remarks] = source.elements;
  const exported = await exportForm(page, testInfo);
  expect(exported.definition).toEqual({ ...source, elements: [
    { ...reference, placeholder: 'RS-000', maskType: 'pattern', maskSettings: { pattern: 'RS-999', saveMaskedValue: true }, defaultValue: 'RS-012' },
    capacity,
    { ...suggestion, defaultValueExpression: '{capacite} / 2' },
    { ...places, maxValueExpression: '{capacite}',
      maxErrorText: 'Choisissez un nombre de places adapté à la capacité.' },
    opening,
    { ...arrival, minValueExpression: '{ouverture}' },
    { ...contact, inputType: 'email' },
    remarks,
  ] });
  await confirmImport(page, exported.path);
  await verifyPreview();
});

test('met en page les champs d’un panneau et conserve la grille après réimport', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/mise-en-page-panneaux.json';
  const source = JSON.parse(await readFile(fixture, 'utf8'));
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const layout = properties.getByRole('group', { name: 'Mise en page', exact: true });
  const contact = page.getByRole('button', { name: 'Nom du contact, obligatoire' });
  const reference = page.getByRole('button', { name: 'Référence du dossier', exact: true });
  const address = page.getByRole('button', { name: 'Adresse, panneau' });
  const previewButton = page.getByRole('button', { name: 'Aperçu', exact: true });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const history = page.getByRole('group', { name: 'Historique' });

  async function dimension(label: string, value: string) {
    const input = layout.getByLabel(label, { exact: true });
    await input.fill(value);
    await input.press('Enter');
    await expect(input).toBeFocused();
  }

  async function checkContactLayout(selectedCard: Locator, capture = false) {
    await previewButton.click();
    const first = preview.getByRole('textbox', { name: 'Référence du dossier' });
    const second = preview.getByRole('textbox', { name: /Nom du contact/ });
    const firstBox = (await first.boundingBox())!;
    const secondBox = (await second.boundingBox())!;
    expect(firstBox.x).toBeLessThan(secondBox.x);
    expect(Math.abs(firstBox.y - secondBox.y)).toBeLessThan(2);
    expect(secondBox.width).toBeGreaterThan(firstBox.width);
    await expect(preview.getByRole('textbox', { name: 'Indications d’accès' })).toBeHidden();
    if (capture) await preview.screenshot({ path: testInfo.outputPath('mise-en-page-bureau.png') });
    await preview.getByRole('button', { name: 'Mobile' }).press('Enter');
    await expect.poll(async () => (await second.boundingBox())!.y - (await first.boundingBox())!.y).toBeGreaterThan(30);
    const screen = preview.locator('.fq-preview-form');
    await expect.poll(() => screen.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    if (capture) await preview.screenshot({ path: testInfo.outputPath('mise-en-page-mobile.png') });
    await first.fill('LIV-051');
    await first.press('Tab');
    await expect(preview.getByRole('textbox', { name: 'Indications d’accès' })).toBeVisible();
    await preview.getByRole('button', { name: 'Réponses de test' }).click();
    await expect(preview.locator('pre')).toContainText('"dossier": "LIV-051"');
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
    await expect(selectedCard).toBeFocused();
  }

  await page.goto(demo);
  await confirmImport(page, fixture);
  await contact.click();
  await dimension('Largeur', '60%');
  await dimension('Largeur minimale', '180px');
  await dimension('Largeur maximale', '80%');
  await dimension('Largeur', 'invalide');
  await expect(layout.getByLabel('Largeur', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await dimension('Largeur', '60%');
  await reference.click();
  await dimension('Largeur', '40%');
  await dimension('Largeur minimale', '160px');
  await properties.getByRole('combobox', { name: 'Disposition', exact: true }).selectOption('same');
  const moveUp = properties.getByRole('button', { name: 'Monter' });
  await moveUp.press('Enter');
  await expect(moveUp).toBeFocused();
  await expect(reference).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status').filter({ hasText: 'position 1 sur 4' })).toBeVisible();
  await history.getByRole('button', { name: 'Annuler' }).press('Enter');
  await expect(moveUp).toHaveAttribute('aria-disabled', 'false');
  await history.getByRole('button', { name: 'Rétablir' }).press('Enter');
  await expect(moveUp).toHaveAttribute('aria-disabled', 'true');
  await contact.click();
  await properties.getByRole('combobox', { name: 'Disposition', exact: true }).selectOption('same');
  const slots = page.getByRole('button', { name: 'Créneaux possibles', exact: true });
  await slots.click();
  await layout.getByLabel('Colonnes des options').selectOption('2');
  await checkContactLayout(slots, true);

  await page.getByRole('tab', { name: 'Réglages' }).click();
  await page.getByLabel('Disposition du formulaire').selectOption('grid');
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await address.click();
  await layout.getByLabel('Position des titres des questions').selectOption('left');
  await dimension('Largeur des titres alignés à gauche', '80px');
  await dimension('Largeur des titres de la colonne 1', '96px');
  const col1 = layout.getByLabel('Largeur de la colonne 1 (%)', { exact: true });
  const col2 = layout.getByLabel('Largeur de la colonne 2 (%)', { exact: true });
  const applyWidths = layout.getByRole('button', { name: 'Appliquer les largeurs de colonnes' });
  await col1.fill('65');
  await col2.fill('50');
  await expect(applyWidths).toBeDisabled();
  await expect(layout.getByText('La somme des largeurs ne peut pas dépasser 100%.')).toBeVisible();
  await col2.fill('35');
  await applyWidths.press('Enter');
  await page.getByRole('button', { name: 'Indications d’accès', exact: true }).click();
  await layout.getByLabel('Colonnes occupées').fill('2');
  await layout.getByRole('combobox', { name: 'Position du titre', exact: true }).selectOption('bottom');
  await address.click();
  await layout.screenshot({ path: testInfo.outputPath('mise-en-page-proprietes.png') });

  const { definition, path } = await exportForm(page, testInfo);
  const [originalPanel] = source.pages[0].elements;
  const [originalName, originalReference, originalAddress, originalChoices] = originalPanel.elements;
  expect(definition).toEqual({ ...source, gridLayoutEnabled: true, pages: [{ ...source.pages[0], elements: [{
    ...originalPanel,
    elements: [
      { ...originalReference, startWithNewLine: false, width: '40%', minWidth: '160px' },
      { ...originalName, startWithNewLine: false, width: '60%', minWidth: '180px', maxWidth: '80%' },
      { ...originalAddress, questionTitleLocation: 'left', questionTitleWidth: '80px', gridLayoutColumns: [
        { ...originalAddress.gridLayoutColumns[0], width: 65, questionTitleWidth: '96px' }, { width: 35 },
      ], elements: [originalAddress.elements[0], originalAddress.elements[1], { ...originalAddress.elements[2], colSpan: 2, titleLocation: 'bottom' }] },
      { ...originalChoices, colCount: 2 },
    ],
  }] }] });

  await confirmImport(page, path);
  await page.getByRole('button', { name: 'Modifier la page' }).click();
  await expect(layout.getByLabel('Position des titres des questions')).toHaveValue('default');
  await expect(layout.getByRole('group', { name: 'Colonnes de la grille' })).toBeVisible();
  await address.click();
  await expect(col1).toHaveValue('65');
  await expect(col2).toHaveValue('35');
  await expect(layout.getByLabel('Position des titres des questions')).toHaveValue('left');
  await checkContactLayout(address);
  await previewButton.click();
  await expect(preview.locator('[data-key]:has(> [data-name="rue"])')).toHaveCSS('flex-basis', '65%');
  await expect(preview.locator('[data-key]:has(> [data-name="ville"])')).toHaveCSS('flex-basis', '35%');
  await expect(preview.getByRole('textbox', { name: 'Rue', exact: true })).toBeVisible();
  await expect(preview.getByRole('textbox', { name: 'Ville', exact: true })).toBeVisible();
});

test('règle le formulaire et vérifie la fin puis la redirection dans le rendu répondant', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/reglages-formulaire.json';
  const source = JSON.parse(await readFile(fixture, 'utf8'));
  const message = '<p>Merci {contact}, votre visite est confirmée.</p>';
  const redirect = '?mode=confirmation-test';

  async function answer(form: Locator) {
    await expect(form.getByText('Préparez votre inscription en deux étapes.', { exact: true })).toBeVisible();
    await form.getByRole('button', { name: 'Commencer la visite' }).click();
    await expect(form.getByRole('tab', { name: 'Votre contact', exact: true })).toBeVisible();
    const next = form.getByRole('button', { name: 'Poursuivre' });
    await next.click();
    await expect(form.getByText('La réponse à cette question est obligatoire.')).toBeVisible();
    await form.getByRole('textbox', { name: /Nom du contact/ }).fill('Amina Dossou');
    await next.click();
    await expect(form.getByRole('button', { name: 'Retour' })).toBeVisible();
    await form.getByText('Matin', { exact: true }).click();
    await form.getByRole('button', { name: 'Confirmer la visite' }).click();
  }

  await page.goto(demo);
  await confirmImport(page, fixture);
  const designer = page.getByRole('tab', { name: 'Concepteur' });
  const settingsTab = page.getByRole('tab', { name: 'Réglages' });
  await designer.press('ArrowRight');
  await expect(settingsTab).toBeFocused();
  const settings = page.getByRole('tabpanel', { name: 'Réglages' });
  await expect(settings.getByLabel('Numérotation des questions')).toHaveValue('off');
  await settings.getByLabel('Numérotation des questions').selectOption('onPage');
  await settings.getByLabel('Numéroter les pages').check();
  await settings.getByLabel('Afficher la barre de progression').check();
  await settings.getByLabel('Position de la barre').selectOption('aboveHeader');
  await settings.getByLabel('Afficher les libellés des pages').check();
  await settings.getByLabel('Bouton Démarrer', { exact: true }).fill('Commencer la visite');
  await settings.getByLabel('Bouton Précédent', { exact: true }).fill('Retour');
  await settings.getByLabel('Bouton Suivant · fr', { exact: true }).fill('Poursuivre');
  await settings.getByLabel('Bouton Terminer', { exact: true }).fill('Confirmer la visite');
  await settings.getByLabel('Position du logo').selectOption('right');
  await settings.getByLabel('Utiliser la première page comme page de départ').check();
  const completion = settings.getByRole('textbox', { name: 'Message de fin (HTML) · fr' });
  await completion.fill(message);
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(completion).toHaveValue(source.completedHtml.fr);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(completion).toHaveValue(message);

  await designer.click();
  await page.getByRole('button', { name: 'Coordonnées', exact: true }).click();
  await page.getByRole('combobox', { name: 'Boutons de navigation', exact: true }).selectOption('show');
  await page.getByLabel('Libellé dans la progression').fill('Votre contact');

  await page.getByRole('link', { name: 'Tester le brouillon' }).click();
  const logo = page.getByRole('main').locator(`img[src="${source.logo}"]`);
  const title = page.getByText('Inscription à une visite', { exact: true });
  await expect(logo).toBeVisible();
  expect((await logo.boundingBox())!.x).toBeGreaterThan((await title.boundingBox())!.x);
  await answer(page.getByRole('main'));
  await expect(page.getByText('Merci Amina Dossou, votre visite est confirmée.')).toBeVisible();

  await page.getByRole('link', { name: 'Ouvrir l’éditeur' }).click();
  await settingsTab.click();
  const url = settings.getByLabel('Adresse de redirection');
  await url.fill('mailto:confirmation@example.test');
  await url.press('Enter');
  await expect(settings.getByRole('alert')).toContainText('chemin relatif valide');
  await url.fill(redirect);
  await url.press('Enter');
  await expect(settings.getByRole('alert')).toHaveCount(0);
  const { path, definition } = await exportForm(page, testInfo);
  const { firstPageIsStarted, ...original } = source;
  expect(definition).toEqual({
    ...original,
    showQuestionNumbers: 'onPage', showPageNumbers: true,
    showProgressBar: true, progressBarLocation: 'aboveHeader', progressBarShowNavigationText: true,
    startSurveyText: 'Commencer la visite', pagePrevText: 'Retour', completeText: 'Confirmer la visite',
    pageNextText: { ...source.pageNextText, fr: 'Poursuivre' },
    logoPosition: 'right', firstPageIsStartPage: true,
    completedHtml: { ...source.completedHtml, fr: message }, navigateToUrl: redirect,
    pages: [source.pages[0], {
      name: source.pages[1].name, title: source.pages[1].title, referenceInterne: source.pages[1].referenceInterne,
      elements: source.pages[1].elements, showNavigationButtons: true, navigationTitle: 'Votre contact',
    }, source.pages[2]],
  });
  await confirmImport(page, path);
  await expect(url).toHaveValue(redirect);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await answer(preview);
  await expect(preview.getByText('Merci Amina Dossou, votre visite est confirmée.')).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  await page.getByRole('link', { name: 'Tester le brouillon' }).click();
  await answer(page.getByRole('main'));
  await expect(page).toHaveURL(new RegExp('\\?mode=confirmation-test$'));
  await expect(page.getByRole('heading', { name: 'Redirection réussie' })).toBeVisible();
});

test('personnalise l’éditeur installé et retrouve les modèles après réimport', async ({ page }, testInfo) => {
  await page.goto('exemple-react/');
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Limiter l’éditeur' }).check();
  await expect(page.getByRole('tab', { name: 'JSON', exact: true, includeHidden: true })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Réglages', exact: true, includeHidden: true })).toHaveCount(0);
  const designer = page.getByRole('tab', { name: 'Concepteur' });
  await expect(designer).toHaveAttribute('aria-selected', 'true');
  await designer.press('End');
  await expect(page.getByRole('tab', { name: 'Traductions' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(designer).toBeFocused();

  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  await expect(palette.getByRole('button')).toHaveCount(5);
  await expect(palette.getByRole('button', { name: /^Oui \/ Non/ })).toBeVisible();
  const contactTemplate = palette.getByRole('button', { name: /^Moyen de contact/ });
  const options = page.getByRole('group', { name: 'Options', exact: true });
  const title = page.getByLabel('Libellé', { exact: true });
  await contactTemplate.click();
  await expect(page.getByLabel('Nom technique', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Texte d’aide', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Réponse obligatoire' })).toBeChecked();
  await title.fill('Contact principal');
  await expect(page.getByRole('group', { name: 'Mise en page', exact: true })).toHaveCount(0);
  await options.getByLabel('Option 1', { exact: true }).fill('Adresse électronique');
  await contactTemplate.click();
  await expect(options.getByLabel('Option 1', { exact: true })).toHaveValue('Courriel');
  const secondContact = page.getByRole('button', { name: 'Moyen de contact, obligatoire', exact: true });
  await expect(secondContact).toBeVisible();
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(secondContact).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(secondContact).toBeVisible();
  await palette.getByRole('button', { name: /^Accord de rappel/ }).click();

  const exported = await exportForm(page, testInfo);
  const [first, second, agreement] = exported.definition.pages[0].elements;
  expect(new Set([first.name, second.name, agreement.name]).size).toBe(3);
  expect(first.description).toBe('Choisissez votre moyen de contact préféré.');
  expect(first.choices[0]).toEqual({ value: 'courriel', text: 'Adresse électronique' });
  expect(second.choices[0]).toEqual({ value: 'courriel', text: 'Courriel' });
  expect(agreement).toMatchObject({ type: 'boolean', displayMode: 'radio', labelTrue: 'Oui, rappelez-moi', labelFalse: 'Non, merci' });
  await confirmImport(page, exported.path);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByText('Oui, rappelez-moi', { exact: true }).click();
  await preview.getByRole('button', { name: 'Réponses de test' }).click();
  await expect(preview.getByText(new RegExp(`"${agreement.name}": true`))).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  expect((await exportForm(page, testInfo)).definition).toEqual(exported.definition);
});

test('verrouille l’édition en lecture seule et garde l’aperçu interactif', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/configuration-integrateur.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto('exemple-react/');
  await confirmImport(page, fixture);
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'Document SurveyJS' });
  const original = await source.inputValue();
  await source.fill(original.replace('Demande de rappel', 'Modification en attente'));

  await page.evaluate(() => {
    const readFileText = File.prototype.text;
    File.prototype.text = function () {
      if (this.name !== 'import-en-attente.json') return readFileText.call(this);
      return new Promise((resolve, reject) => {
        document.addEventListener('reprendre-import-test', () => {
          void readFileText.call(this).then(resolve, reject);
        }, { once: true });
      });
    };
  });
  const importButton = page.getByRole('button', { name: 'Importer le JSON' });
  const chooser = page.waitForEvent('filechooser');
  await importButton.click();
  await (await chooser).setFiles({
    name: 'import-en-attente.json', mimeType: 'application/json', buffer: Buffer.from(original),
  });
  const readOnly = page.getByRole('checkbox', { name: 'Lecture seule' });
  await readOnly.check();
  await expect(source).toHaveAttribute('readonly', '');
  await expect(source).toHaveValue(original);
  await expect(page.getByRole('button', { name: 'Appliquer le JSON' })).toBeDisabled();
  await expect(importButton).toBeDisabled();
  await expect(page.getByRole('group', { name: 'Historique' }).getByRole('button', { name: 'Annuler' })).toBeDisabled();
  await page.evaluate(() => document.dispatchEvent(new Event('reprendre-import-test')));
  await expect(page.getByRole('dialog', { name: 'Remplacer le brouillon par ce formulaire ?' })).toBeHidden();

  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Précisions', exact: true }).click();
  await expect(page.getByLabel('Libellé', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Dupliquer', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Supprimer la question' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Ajouter une page' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Modifier le titre' })).toBeDisabled();
  await expect(page.locator('.fq-drag-handle')).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: 'Types de questions' }).getByRole('button', { name: /^Texte Une réponse libre/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Contact', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Règles' }).click();
  await expect(page.getByRole('combobox', { name: 'Cible de la règle' })).toBeDisabled();
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await expect(page.getByLabel('Numérotation des questions')).toBeDisabled();
  await expect(page.getByLabel('Adresse de redirection')).toBeDisabled();
  await page.getByRole('tab', { name: 'Thème' }).click();
  await expect(page.getByRole('button', { name: 'Importer le thème' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Exporter le thème' })).toBeEnabled();
  await page.getByRole('tab', { name: 'Traductions' }).click();
  await expect(page.getByRole('button', { name: 'Importer le CSV' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Exporter le CSV' })).toBeEnabled();

  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByRole('textbox', { name: /^Précisions/ }).fill('Rappeler en matinée');
  await preview.getByRole('button', { name: 'Réponses de test' }).click();
  await expect(preview.getByText(/"precisions": "Rappeler en matinée"/)).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  expect((await exportForm(page, testInfo)).definition).toEqual(expected);
  const saved = await page.evaluate(() => localStorage.getItem('exemple-react.formulaire'));
  expect(JSON.parse(saved!)).toEqual(expected);

  await page.getByRole('checkbox', { name: 'Limiter l’éditeur' }).check();
  await readOnly.uncheck();
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Coordonnées', exact: true }).click();
  await page.getByRole('button', { name: 'Précisions', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dupliquer', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Libellé', { exact: true })).toBeEditable();
  expect((await exportForm(page, testInfo)).definition).toEqual(expected);
});

test('règle les pièces jointes, refuse les fichiers hors limite et efface une signature', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/fichiers-signature.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto('exemple-react/');
  await addQuestion(page, 'Fichier', 'Nouvelle pièce');
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await expect(properties.getByRole('group', { name: 'Téléversement' })).toBeVisible();
  await addQuestion(page, 'Signature', 'Nouvel accord');
  await expect(properties.getByLabel('Adapter l’affichage à la largeur disponible')).toBeChecked();

  await confirmImport(page, fixture);
  await page.getByRole('button', { name: 'Justificatifs, obligatoire' }).click();
  const maxSize = properties.getByLabel('Taille maximale par fichier (octets)');
  await expect(maxSize).toHaveValue('1024');
  await maxSize.fill('2048');
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(maxSize).toHaveValue('1024');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(maxSize).toHaveValue('2048');
  await expect(properties.getByLabel('Stockage')).toHaveValue('host');

  await page.getByRole('button', { name: 'Signature du demandeur, obligatoire' }).click();
  await properties.getByLabel('Largeur de la signature (px)').fill('440');
  await expect(properties.getByLabel('Format de la signature')).toHaveValue('jpeg');
  const exported = await exportForm(page, testInfo);
  expected.pages[0].elements[0].maxSize = 2048;
  expected.pages[0].elements[1].signatureWidth = 440;
  expect(exported.definition).toEqual(expected);

  const demoPage = await browser.newPage();
  try {
    await demoPage.goto(demo);
    await confirmImport(demoPage, exported.path);
    await demoPage.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = demoPage.getByRole('dialog', { name: 'Aperçu du formulaire' });
    const fileField = preview.locator('[data-name="justificatifs"]');
    await expect(fileField.locator('input[type="file"]')).toHaveAttribute('accept', '.txt,text/plain');
    const file = { name: 'justificatif.txt', mimeType: 'text/plain', buffer: Buffer.from('Pièce de test') };

    async function upload(files: typeof file[]) {
      const chooser = demoPage.waitForEvent('filechooser');
      await fileField.locator('label[for]').click();
      await (await chooser).setFiles(files);
    }

    await upload([{ ...file, name: 'trop-lourd.txt', buffer: Buffer.alloc(2049, 'a') }]);
    await expect(fileField.getByText(/La taille du fichier ne doit pas excéder/)).toBeVisible();
    await upload([file]);
    await expect(fileField.getByRole('link', { name: file.name })).toBeVisible();
    await upload([{ ...file, name: 'second.txt' }, { ...file, name: 'troisieme.txt' }]);
    await expect(fileField.getByText(/Le nombre maximal de fichiers.*est 2/)).toBeVisible();

    await preview.getByRole('button', { name: 'Réponses de test' }).click();
    const answers = preview.getByRole('region', { name: 'Réponses de test' });
    await expect(answers).toContainText(file.name);
    await expect(answers).not.toContainText('trop-lourd.txt');
    await expect(answers).not.toContainText('troisieme.txt');
    await preview.getByRole('button', { name: 'Mobile' }).click();
    const signatureField = preview.locator('[data-name="signature"]');
    const canvas = signatureField.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    await expect(canvas).toHaveAttribute('width', '440');
    await expect(canvas).toHaveAttribute('height', '150');
    const bounds = (await canvas.boundingBox())!;
    expect(bounds.width).toBeLessThan(390);
    await demoPage.mouse.move(bounds.x + 20, bounds.y + 20);
    await demoPage.mouse.down();
    await demoPage.mouse.move(bounds.x + 100, bounds.y + 40, { steps: 8 });
    await demoPage.mouse.move(bounds.x + 130, bounds.y + 12, { steps: 5 });
    await demoPage.mouse.up();
    await expect(canvas).toBeFocused();
    await preview.getByRole('button', { name: 'Réponses de test' }).focus();
    await expect(answers).toContainText('"signature": "data:image/jpeg;base64,');
    await signatureField.getByRole('button', { name: 'Vider' }).click();
    await expect(answers).not.toContainText('"signature"');
    await preview.getByRole('button', { name: 'Terminer' }).click();
    await expect(signatureField.getByText('La réponse à cette question est obligatoire.')).toBeVisible();

    await preview.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
    await expect(answers.getByText('Aucune réponse de test.')).toBeVisible();
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
    expect((await exportForm(demoPage, testInfo)).definition).toEqual(expected);
  } finally {
    await demoPage.close();
  }
});

test('réimporte les réglages des pièces et restitue les références du stockage public', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/fichiers-signature.json';
  const definition = JSON.parse(await readFile(fixture, 'utf8'));
  definition.pages[0].elements[0].confirmRemoveMessage = { default: 'Retirer {0} ?', en: 'Remove {0}?' };
  const draftPath = testInfo.outputPath('pieces-a-configurer.json');
  await writeFile(draftPath, JSON.stringify(definition));
  const image = JSON.parse(await readFile('docs/exemples/parite-creator-types.json', 'utf8'))
    .pages[0].elements.find(({ type }) => type === 'image').imageLink;
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await page.addInitScript(() => {
    navigator.mediaDevices.enumerateDevices = async () => [];
  });
  await page.goto('exemple-react/');
  await confirmImport(page, draftPath);
  await page.getByRole('button', { name: 'Justificatifs, obligatoire' }).click();
  const source = properties.getByLabel('Source des fichiers');
  await source.selectOption('file-camera');
  await properties.getByLabel('Caméra préférée').selectOption('environment');
  await properties.getByRole('checkbox', { name: 'Documents' }).check();
  await properties.getByLabel('Demander confirmation avant la suppression').check();
  await properties.getByText('Messages et boutons de téléversement').click();
  await properties.getByLabel('Message sans fichier', { exact: true }).fill('Déposez votre justificatif');
  await properties.getByLabel('Bouton de sélection de fichier').fill('Joindre un justificatif');
  await properties.getByLabel('Bouton de retrait d’un fichier').fill('Retirer cette pièce');
  await properties.getByLabel('Bouton de retrait de tous les fichiers').fill('Tout retirer');
  await properties.getByLabel('Confirmation pour un fichier').fill('Confirmer le retrait de {0} ?');
  await properties.getByLabel('Confirmation pour tous les fichiers').fill('Retirer toutes les pièces ?');
  await properties.getByRole('group', { name: 'Téléversement' }).screenshot({
    path: testInfo.outputPath('sources-fichiers.png'),
  });
  await page.getByRole('button', { name: 'Signature du demandeur, obligatoire' }).click();
  const min = properties.getByLabel('Largeur minimale du trait (px)');
  const max = properties.getByLabel('Largeur maximale du trait (px)');
  await min.fill('3.5');
  await max.focus();
  await expect(properties.getByText('La largeur minimale doit être inférieure ou égale à la largeur maximale.')).toBeVisible();
  await max.fill('4.5');
  await min.focus();
  await expect(max).toHaveAttribute('aria-invalid', 'false');
  await properties.getByLabel('Adresse de l’image de fond').fill(image);
  await properties.getByRole('group', { name: 'Pavé de signature' }).screenshot({
    path: testInfo.outputPath('reglages-trait-signature.png'),
  });
  const exported = await exportForm(page, testInfo);
  const [uploaded, signed] = exported.definition.pages[0].elements;
  expect(uploaded).toMatchObject({
    acceptedCategories: ['document'], sourceType: 'file-camera', cameraFacingMode: 'environment', confirmDelete: true,
    confirmRemoveMessage: { default: 'Confirmer le retrait de {0} ?', en: 'Remove {0}?' },
    referenceExterne: 'PIECE-01', storeDataAsText: false, waitForUpload: true,
  });
  expect(signed).toMatchObject({ backgroundImage: image, penMinWidth: 3.5, penMaxWidth: 4.5, storeDataAsText: false });
  await confirmImport(page, exported.path);
  expect((await exportForm(page, testInfo)).definition).toEqual(exported.definition);

  await page.getByRole('button', { name: 'Tester le stockage des pièces en mode public' }).click();
  const fileField = page.locator('[data-name="justificatifs"]');
  await expect(fileField.getByText('Déposez votre justificatif')).toBeVisible();
  await expect(fileField.locator('input[type="file"]')).toHaveAttribute('accept', /\.pdf/);
  await expect(fileField.locator('label[for]')).toHaveAccessibleName('Joindre un justificatif');
  const chooser = page.waitForEvent('filechooser');
  await fileField.locator('label[for]').click();
  await (await chooser).setFiles(['retirer.txt', 'garder.txt'].map((name) => ({
    name, mimeType: 'text/plain', buffer: Buffer.from(name),
  })));
  const removed = fileField.getByRole('link', { name: 'retirer.txt' });
  const retained = fileField.getByRole('link', { name: 'garder.txt' });
  await expect(retained).toHaveAttribute('href', 'data:text/plain;base64,' + Buffer.from('garder.txt').toString('base64'));
  const popups = page.getByRole('region', { name: 'Aperçu du formulaire' }).locator('.sv-popup');
  const confirmAll = popups.filter({ hasText: 'Retirer toutes les pièces ?' });
  const confirmOne = popups.filter({ hasText: 'Confirmer le retrait de retirer.txt ?' });
  await fileField.getByRole('button', { name: 'Tout retirer' }).click();
  await confirmAll.getByRole('button', { name: 'Annuler', exact: true }).click();
  const remove = fileField.getByRole('button', { name: 'Retirer cette pièce' }).first();
  await remove.click();
  await confirmOne.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(confirmOne).toBeHidden();
  await expect(removed).toBeVisible();
  await remove.click();
  await confirmOne.getByRole('button', { name: /D’ACCORD/i }).click();
  await expect(removed).toHaveCount(0);
  await expect(retained).toBeVisible();

  const signature = page.locator('[data-name="signature"]');
  await expect(signature.locator('img[role="presentation"]')).toHaveAttribute('src', image);
  const canvas = signature.locator('canvas');
  await canvas.scrollIntoViewIfNeeded();
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + 25, bounds.y + 35);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 125, bounds.y + 50, { steps: 10 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Terminer', exact: true }).focus();
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  const answers = page.getByLabel('Références des pièces dans les réponses');
  await expect(answers).toContainText('"signature": "piece-test-3"');
  expect(JSON.parse((await answers.textContent())!)).toEqual({
    justificatifs: [{ name: 'garder.txt', type: 'text/plain', content: 'piece-test-2' }],
    signature: 'piece-test-3',
  });
});

test('inspecte la visibilité, règle le zoom et retrouve la sélection du concepteur', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/apercu-avance-atelier.json';
  const original = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto(demo);
  await confirmImport(page, fixture);
  const selected = page.getByRole('button', { name: 'Comment participez-vous ?, obligatoire' });
  await selected.click();

  await page.getByText('Aperçu et réglages du concepteur', { exact: true }).click();
  await page.getByLabel('Navigation dans le concepteur').selectOption('select');
  await expect(page.getByRole('combobox', { name: 'Page à modifier' }).locator('option:checked')).toHaveText('Inscription');
  await page.getByLabel('Panneau Types de questions').selectOption('hidden');
  await expect(page.getByRole('complementary', { name: 'Types de questions' })).toHaveCount(0);
  await page.getByLabel('Panneau Propriétés').selectOption('collapsible');
  const propertiesButton = page.getByRole('button', { name: 'Propriétés', exact: true });
  await propertiesButton.press('Enter');
  const close = page.getByRole('button', { name: 'Fermer les propriétés' });
  await expect(close).toBeFocused();
  await close.press('Escape');
  await expect(propertiesButton).toBeFocused();
  await page.getByLabel('Navigation dans l’aperçu').selectOption('stepper');

  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const screen = preview.locator('.fq-preview-form');
  const hidden = preview.getByRole('region', { name: 'Éléments masqués' });
  const inspect = preview.getByRole('button', { name: 'Inspecter les éléments masqués' });
  const respondent = preview.getByRole('button', { name: 'Revenir au mode répondant' });
  const next = preview.getByRole('button', { name: 'Page d’aperçu suivante' });
  const previous = preview.getByRole('button', { name: 'Page d’aperçu précédente' });
  await preview.getByRole('button', { name: 'Mobile', exact: true }).click();
  const width = (await screen.boundingBox())!.width;
  await preview.getByLabel('Zoom').selectOption('125');
  await expect.poll(async () => (await screen.boundingBox())!.width).toBeCloseTo(width * 1.25, 0);
  await inspect.press('Enter');
  await expect(hidden.getByText('Votre groupe', { exact: true })).toBeVisible();
  await expect(hidden.getByText("{profil} = 'groupe'", { exact: true })).toBeVisible();
  await hidden.getByText('Nom de l’organisation', { exact: true }).click();
  await expect(hidden.getByText('organisation', { exact: true })).toBeVisible();
  await expect(screen.getByRole('textbox', { name: 'Nom de l’organisation' })).toHaveCount(0);
  await preview.getByText('En groupe', { exact: true }).click();
  await expect(hidden.getByText('Aucun élément masqué pour ces réponses.')).toBeVisible();
  await respondent.click();
  await next.click();
  await screen.getByRole('textbox', { name: 'Nom de l’organisation' }).fill('Atelier Bénin');
  await previous.click();
  await next.click();
  await expect(screen.getByRole('textbox', { name: 'Nom de l’organisation' })).toHaveValue('Atelier Bénin');
  await previous.click();
  await preview.getByText('Seul', { exact: true }).click();
  await expect(screen.getByRole('textbox', { name: 'Nom du contact' })).toBeVisible();
  await inspect.click();
  await expect(hidden.getByText('Votre groupe', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  await expect.poll(() => preview.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1);
  await preview.press('Escape');
  await expect(selected).toBeFocused();
  expect((await exportForm(page, testInfo)).definition).toEqual(original);

  await page.getByLabel('Navigation dans l’aperçu').selectOption('form');
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await expect(preview.getByRole('group', { name: 'Page de l’aperçu' })).toHaveCount(0);
  await expect(preview.getByRole('combobox', { name: 'Page de l’aperçu' })).toHaveCount(0);
  await expect(screen.getByRole('button', { name: 'Suivant', exact: true })).toBeVisible();
});

test('inspecte un parcours traduit sur plusieurs écrans et réinitialise les réponses', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/apercu-avance-atelier.json';
  const original = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto('exemple-react/');
  await confirmImport(page, fixture);

  const previewButton = page.getByRole('button', { name: 'Aperçu', exact: true });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const pages = preview.getByRole('combobox', { name: 'Page de l’aperçu' });
  const activePage = pages.locator('option:checked');
  const language = preview.getByRole('combobox', { name: 'Langue de l’aperçu' });
  const mobile = preview.getByRole('button', { name: 'Mobile' });
  const tablet = preview.getByRole('button', { name: 'Tablette' });
  const landscape = preview.getByRole('button', { name: 'Paysage' });
  const screen = preview.locator('.fq-preview-form');
  const answers = preview.getByRole('region', { name: 'Réponses de test' });
  const reset = preview.getByRole('button', { name: 'Réinitialiser les réponses' });
  const history = page.getByRole('group', { name: 'Historique' });

  await previewButton.click();
  await expect(activePage).toHaveText('Inscription');
  await expect(pages.getByRole('option', { name: 'Votre groupe' })).toHaveCount(0);
  await mobile.click();
  await expect(screen).toHaveCSS('max-width', '390px');
  await expect(preview.getByRole('button', { name: 'Portrait' })).toHaveAttribute('aria-pressed', 'true');
  await preview.getByRole('button', { name: 'Réponses de test', exact: true }).click();
  await expect(answers).toHaveText(/Aucune réponse de test/);

  await preview.getByText('En groupe', { exact: true }).click();
  await pages.selectOption({ label: 'Votre groupe' });
  await preview.getByRole('textbox', { name: 'Nom de l’organisation' }).fill('Atelier Bénin');
  await language.selectOption('en');
  await expect(activePage).toHaveText('Your group');
  await expect(preview.getByRole('textbox', { name: 'Organization name' })).toHaveValue('Atelier Bénin');
  await expect(preview.getByText('Indiquez le nom utilisé pour l’inscription.')).toBeVisible();
  await expect(answers.locator('pre')).toContainText('"organisation": "Atelier Bénin"');
  await expect(answers.locator('pre')).toContainText('"profil": "groupe"');

  await landscape.click();
  await expect(screen).toHaveCSS('max-width', '844px');
  await expect(screen).toHaveCSS('height', '390px');
  await tablet.click();
  await expect(screen).toHaveCSS('max-width', '1024px');
  await expect(activePage).toHaveText('Your group');
  await expect(preview.getByRole('textbox', { name: 'Organization name' })).toHaveValue('Atelier Bénin');
  await expect(screen.locator('.sd-root-modern')).toHaveCSS('--sjs2-color-project-brand-600', '#7c3aed');
  await preview.getByRole('button', { name: 'Next' }).click();
  await expect(activePage).toHaveText('Contact details');

  await reset.click();
  await expect(activePage).toHaveText('Registration');
  await expect(tablet).toHaveAttribute('aria-pressed', 'true');
  await expect(landscape).toHaveAttribute('aria-pressed', 'true');
  await expect(language).toHaveValue('en');
  await expect(answers).toHaveText(/Aucune réponse de test/);

  await preview.getByText('Individual', { exact: true }).click();
  await expect(activePage).toHaveText('Contact details');
  await expect(pages.getByRole('option', { name: 'Your group' })).toHaveCount(0);
  await preview.getByRole('textbox', { name: 'Contact name' }).fill('Amina Dossou');
  await preview.getByRole('button', { name: 'Complete', exact: true }).click();
  await expect(preview.getByText('Test completed')).toBeVisible();
  await expect(pages).toBeDisabled();
  await expect(answers.locator('pre')).toContainText('"contact": "Amina Dossou"');
  await expect(answers.locator('pre')).toContainText('"profil": "individuel"');
  await expect(answers.locator('pre')).not.toContainText('"organisation"');

  await reset.click();
  await page.setViewportSize({ width: 320, height: 720 });
  await expect.poll(() => preview.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1);
  await expect(activePage).toHaveText('Registration');
  await expect(answers).toHaveText(/Aucune réponse de test/);
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();

  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('heading', { name: 'Inscription à l’atelier', exact: true })).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  const exported = await exportForm(page, testInfo);
  expect(exported.definition).toEqual(original);

  const imported = await browser.newPage();
  try {
    await imported.goto(new URL(`/${demo}`, page.url()).href);
    await confirmImport(imported, exported.path);
    await imported.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const importedPreview = imported.getByRole('dialog', { name: 'Aperçu du formulaire' });
    await expect(importedPreview.getByRole('combobox', { name: 'Langue de l’aperçu' })).toHaveValue('fr');
    await importedPreview.getByText('En groupe', { exact: true }).click();
    await importedPreview.getByRole('button', { name: 'Suivant', exact: true }).click();
    await expect(importedPreview.getByRole('textbox', { name: 'Nom de l’organisation' })).toHaveValue('');
    await importedPreview.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
    await importedPreview.getByText('Seul', { exact: true }).click();
    await expect(importedPreview.getByRole('textbox', { name: 'Nom du contact' })).toHaveValue('');
  } finally {
    await imported.close();
  }
});

test('échange les traductions en CSV et garde les réponses lors du changement de langue', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/traductions-atelier.json';
  const original = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto('exemple-react/');
  await confirmImport(page, fixture);

  const tab = page.getByRole('tab', { name: 'Traductions' });
  const panel = page.getByRole('tabpanel', { name: 'Traductions' });
  const opening = panel.getByRole('combobox', { name: 'Langue d’ouverture' });
  const language = panel.getByRole('combobox', { name: 'Langue à modifier' });
  const title = panel.getByRole('textbox', { name: 'Libellé de la question' });
  const history = page.getByRole('group', { name: 'Historique' });
  await tab.click();
  await expect(opening).toHaveValue('fr');
  await panel.getByRole('combobox', { name: 'Ajouter une langue' }).selectOption('en');
  await panel.getByRole('button', { name: 'Ajouter la langue' }).click();
  await expect(language).toHaveValue('en');
  await panel.getByRole('combobox', { name: 'Contenu à traduire' }).selectOption('/elements/nom/profil');
  await title.fill('What is your profile?');
  await panel.getByRole('textbox', { name: 'Option · organisation' }).fill('Organization');
  await panel.getByRole('textbox', { name: 'Message pour une réponse manquante' }).fill('Choose a profile.');
  await expect(panel.getByRole('textbox', { name: 'Texte d’aide' })).toBeEmpty();

  const downloading = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Exporter le CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('traductions.csv');
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('champ,default,fr,en');
  const file = panel.locator('input[type="file"]');
  await file.setInputFiles({ name: 'invalide.csv', mimeType: 'text/csv', buffer: Buffer.from(csv + '/absent,,,invalide\n') });
  await expect(panel.getByRole('alert')).toContainText('est introuvable dans le formulaire');
  await expect(title).toHaveValue('What is your profile?');

  const edited = csv.replace('What is your profile?', 'Which profile fits you?').replace('Choose a profile.', 'Please choose a profile.');
  await file.setInputFiles({ name: 'traductions.csv', mimeType: 'text/csv', buffer: Buffer.from(edited) });
  await expect(panel.getByRole('status')).toHaveText('Traductions importées depuis « traductions.csv ».');
  await expect(title).toHaveValue('Which profile fits you?');
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(title).toHaveValue('What is your profile?');
  await expect(panel.getByRole('textbox', { name: 'Message pour une réponse manquante' })).toHaveValue('Choose a profile.');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(title).toHaveValue('Which profile fits you?');
  await opening.selectOption('en');

  await page.setViewportSize({ width: 320, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const previewLanguage = preview.getByRole('combobox', { name: 'Langue de l’aperçu' });
  await expect(previewLanguage).toHaveValue('en');
  await preview.getByRole('button', { name: 'Mobile' }).click();
  await expect(preview.getByText('Which profile fits you?', { exact: true })).toBeVisible();
  await expect(preview.getByText('Choisissez votre profil pour continuer.', { exact: true })).toBeVisible();
  await preview.getByRole('button', { name: /^(Next|Complete)$/ }).click();
  await expect(preview.getByText('Please choose a profile.', { exact: true })).toBeVisible();
  await preview.getByText('Organization', { exact: true }).click();
  await preview.getByRole('textbox', { name: 'Nom complet' }).fill('Amina Dossou');
  await previewLanguage.selectOption('fr');
  await expect(preview.getByText('Quel est votre profil ?', { exact: true })).toBeVisible();
  await expect(preview.getByRole('radio', { name: 'Organisation' })).toBeChecked();
  await previewLanguage.selectOption('en');
  await expect(preview.getByRole('textbox', { name: 'Nom complet' })).toHaveValue('Amina Dossou');
  await preview.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(preview.getByText('Nom de l’organisation', { exact: true })).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();

  const exported = await exportForm(page, testInfo);
  original.locale = 'en';
  original.formesquisseLocales = ['en', 'fr'];
  const profile = original.pages[0].elements[0];
  profile.title = { default: 'Quel est votre profil ?', en: 'Which profile fits you?' };
  profile.requiredErrorText = { default: 'Choisissez un profil.', en: 'Please choose a profile.' };
  profile.choices[1].text = { default: 'Organisation', en: 'Organization' };
  expect(exported.definition).toEqual(original);

  await page.reload();
  await tab.click();
  await expect(opening).toHaveValue('en');
  await opening.selectOption('fr');
  await language.selectOption('en');
  await panel.getByRole('button', { name: 'Retirer cette langue' }).click();
  await page.getByRole('dialog', { name: /Retirer la langue/ }).getByRole('button', { name: 'Retirer la langue' }).click();
  await expect(language.locator('option[value="en"]')).toHaveCount(0);
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(language.locator('option[value="en"]')).toHaveCount(1);

  const imported = await browser.newPage();
  try {
    await imported.goto(new URL(`/${demo}`, page.url()).href);
    await confirmImport(imported, exported.path);
    await imported.getByRole('button', { name: 'Aperçu', exact: true }).click();
    await expect(imported.getByRole('dialog').getByText('Which profile fits you?', { exact: true })).toBeVisible();
    await expect(imported.getByRole('dialog').getByText('Choisissez votre profil pour continuer.', { exact: true })).toBeVisible();
  } finally {
    await imported.close();
  }
});

test('retrouve le rendu après réimport du thème et isole les styles de l’application hôte', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/formulaire-simple.json';
  const form = JSON.parse(await readFile(fixture, 'utf8'));
  const themeTab = page.getByRole('tab', { name: 'Thème' });
  const panel = page.getByRole('tabpanel', { name: 'Thème' });
  const primary = panel.getByRole('textbox', { name: 'Couleur principale' });
  const apply = panel.getByRole('button', { name: 'Appliquer les réglages' });
  const history = page.getByRole('group', { name: 'Historique' });
  const host = page.locator('main');
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const openPreview = page.getByRole('button', { name: 'Aperçu', exact: true });
  const closePreview = preview.getByRole('button', { name: 'Revenir à l’éditeur' });

  async function expectThemedPreview() {
    const survey = preview.locator('.sd-root-modern');
    await expect(preview.getByRole('button', { name: 'Terminer' })).toHaveCSS('background-color', 'rgb(124, 58, 237)');
    await expect(survey.locator('.sd-element__title').first()).toHaveCSS('font-family', /^Georgia, serif(?:,|$)/);
    await expect(survey).toHaveCSS('--sjs2-base-unit-spacing', '10px');
    expect(await survey.evaluate((node) => getComputedStyle(node, '::before').backgroundColor)).toBe('rgb(32, 32, 56)');
  }

  await page.goto('exemple-react/');
  await confirmImport(page, fixture);
  const hostFont = await host.evaluate((node) => getComputedStyle(node).fontFamily);
  await themeTab.click();
  await panel.getByRole('combobox', { name: 'Thème prédéfini' }).selectOption({ label: 'Contrasté sombre' });

  await primary.fill('couleur-invalide');
  await expect(primary).toHaveAttribute('aria-invalid', 'true');
  await expect(apply).toBeDisabled();
  await primary.fill('#7c3aed');
  await panel.getByRole('textbox', { name: 'Couleur de fond' }).fill('#202038');
  await panel.getByRole('combobox', { name: 'Police', exact: true }).selectOption({ label: 'Georgia' });
  await panel.getByRole('combobox', { name: 'Espacement' }).selectOption({ label: 'Aéré' });
  await apply.click();
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(primary).toHaveValue('#9c40ff');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(primary).toHaveValue('#7c3aed');

  await openPreview.click();
  await expectThemedPreview();
  await expect(host).toHaveCSS('font-family', hostFont);
  await expect(host).toHaveCSS('--sjs2-color-project-brand-600', '');
  await expect(closePreview).toHaveCSS('font-family', hostFont);
  await closePreview.click();

  const downloading = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Exporter le thème' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('theme.json');
  const themePath = testInfo.outputPath('theme.json');
  await download.saveAs(themePath);
  const theme = JSON.parse(await readFile(themePath, 'utf8'));
  expect(theme).toMatchObject({ themeName: 'contrast', colorPalette: 'dark' });
  const exported = await exportForm(page, testInfo);
  expect(exported.definition).toEqual({ ...form, formesquisseTheme: theme });

  await panel.getByRole('button', { name: 'Réinitialiser le thème' }).click();
  await expect(primary).toHaveValue('');
  const themeFile = panel.locator('input[type="file"]');
  await themeFile.setInputFiles(fixture);
  await expect(panel.getByRole('alert')).toContainText('Le fichier doit contenir un objet de thème SurveyJS.');
  await expect(primary).toHaveValue('');
  await themeFile.setInputFiles(themePath);
  await expect(primary).toHaveValue('#7c3aed');
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await themeTab.click();
  await expect(primary).toHaveValue('#7c3aed');
  await page.setViewportSize({ width: 320, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await openPreview.click();
  await preview.getByRole('button', { name: 'Mobile' }).click();
  await expectThemedPreview();
  await closePreview.click();

  const demoPage = await browser.newPage();
  try {
    await demoPage.goto(new URL(`/${demo}`, page.url()).href);
    await confirmImport(demoPage, exported.path);
    await demoPage.getByRole('button', { name: 'Aperçu', exact: true }).click();
    await expect(demoPage.getByRole('dialog').getByRole('button', { name: 'Terminer' }))
      .toHaveCSS('background-color', 'rgb(124, 58, 237)');
  } finally {
    await demoPage.close();
  }
});

test('échange indépendamment un en-tête avancé et les styles du formulaire', async ({ page }, testInfo) => {
  const fixture = 'docs/exemples/theme-entete-avance.json';
  const original = JSON.parse(await readFile(fixture, 'utf8'));
  const tab = page.getByRole('tab', { name: 'Thème' });
  const panel = page.getByRole('tabpanel', { name: 'Thème' });
  const file = panel.locator('input[type=file]');
  const apply = panel.getByRole('button', { name: 'Appliquer les réglages' });
  const height = panel.getByLabel('Hauteur sur mobile (px)', { exact: true });
  const open = page.getByRole('button', { name: 'Aperçu', exact: true });
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });

  async function verifyTheme(survey: Locator, headerHeight: number) {
    const header = survey.locator('.sv-header');
    await expect(header).toHaveCSS('background-color', 'rgb(218, 239, 245)');
    await expect(header).toHaveCSS('height', `${headerHeight}px`);
    await expect(header.locator('.sd-title')).toHaveCSS('font-size', '30px');
    await expect(header.locator('.sd-title')).toHaveCSS('font-family', /^Georgia, serif(?:,|$)/);
    await expect(survey.locator('.sd-question').first()).toHaveCSS('background-color', 'rgb(240, 247, 245)');
    await expect(survey.locator('.sd-formbox').first()).toHaveCSS('background-color', 'rgb(239, 233, 250)');
    const background = survey.locator('.sd-root_background-image');
    await expect(background).toHaveCSS('background-size', 'contain');
    await expect(background).toHaveCSS('background-attachment', 'scroll');
    await expect(background).toHaveCSS('opacity', '0.16');
    await expect.poll(() => survey.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  }

  await page.goto('exemple-react/');
  await confirmImport(page, 'docs/exemples/formulaire-simple.json');
  const before = (await exportForm(page, testInfo)).definition;
  await tab.press('Enter');
  await expect(tab).toBeFocused();
  await file.setInputFiles(fixture);
  await expect(panel.getByLabel('Présentation de l’en-tête')).toHaveValue('advanced');
  await height.fill('-1');
  await expect(height).toHaveAttribute('aria-invalid', 'true');
  await expect(apply).toBeDisabled();
  await height.fill('152');
  await panel.getByLabel('Fond de l’en-tête avancé').fill('#daeff5');
  await panel.getByLabel('Fond des champs de saisie').fill('#efe9fa');
  await panel.getByLabel('Ajustement de l’image de fond').selectOption('contain');
  await panel.getByLabel('Défilement de l’image de fond').selectOption('fixed');
  await panel.getByLabel('Opacité de l’image de fond').fill('0.16');
  await apply.press('Enter');
  await panel.getByRole('group', { name: 'Mise en page de l’en-tête avancé' }).screenshot({
    path: testInfo.outputPath('theme-entete-reglages.png'),
  });

  const downloading = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Exporter le thème' }).click();
  const path = testInfo.outputPath('theme.json');
  await (await downloading).saveAs(path);
  const exported = JSON.parse(await readFile(path, 'utf8'));
  expect(exported).toEqual({
    ...original, backgroundImageFit: 'contain', backgroundImageAttachment: 'fixed', backgroundOpacity: 0.16,
    header: { ...original.header, mobileHeight: 152 },
    cssVariables: {
      ...original.cssVariables,
      '--sjs2-color-component-survey-header-default-bg': '#daeff5',
      '--sjs2-color-component-formbox-default-bg': '#efe9fa',
    },
  });
  expect((await exportForm(page, testInfo)).definition).toEqual({ ...before, formesquisseTheme: exported });
  await panel.getByRole('button', { name: 'Réinitialiser le thème' }).click();
  await expect(height).toHaveValue('');
  await file.setInputFiles(path);
  await expect(height).toHaveValue('152');

  await open.press('Enter');
  const survey = preview.locator('.sd-root-modern');
  await verifyTheme(survey, 224);
  await survey.screenshot({ path: testInfo.outputPath('theme-entete-bureau.png') });
  await preview.getByRole('button', { name: 'Mobile' }).press('Enter');
  await verifyTheme(survey, 152);
  await survey.screenshot({ path: testInfo.outputPath('theme-entete-mobile.png') });
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).press('Enter');
  await expect(open).toBeFocused();

  await page.getByRole('button', { name: 'Tester le stockage des pièces en mode public' }).click();
  const publicSurvey = page.locator('.sd-root-modern');
  await verifyTheme(publicSurvey, 224);
  await page.setViewportSize({ width: 390, height: 844 });
  await verifyTheme(publicSurvey, 152);
});

async function verifyMobilePreview(page: Page) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const mobile = preview.getByRole('button', { name: 'Mobile' });
  await mobile.click();
  await expect(mobile).toHaveAttribute('aria-pressed', 'true');
  await expect(preview.locator('.fq-preview-form')).toHaveCSS('max-width', '390px');

  const next = preview.getByRole('button', { name: 'Suivant' });
  const name = preview.getByRole('textbox', { name: /Nom complet/ });
  await preview.getByText('Particulier', { exact: true }).click();
  await next.click();
  await expect(preview.getByText('La réponse à cette question est obligatoire.')).toBeVisible();
  await name.fill('Amina Dossou');

  const activity = preview.getByRole('textbox', { name: /Précisez votre activité/ });
  const description = preview.getByRole('textbox', { name: /Décrivez votre projet/ });
  await next.click();
  await expect(description).toBeVisible();
  await expect(activity).toBeHidden();

  await preview.getByRole('button', { name: 'Précédent' }).click();
  await preview.getByText('Entreprise', { exact: true }).click();
  await next.click();
  await expect(activity).toBeVisible();

  await preview.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
  await expect(name).toHaveValue('');
  await expect(mobile).toHaveAttribute('aria-pressed', 'true');
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

async function verifyWorkshopPreview(page: Page, contactLabel: string) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const next = preview.getByRole('button', { name: 'Suivant' });
  const back = preview.getByRole('button', { name: 'Précédent' });
  const contact = preview.getByRole('textbox', { name: contactLabel });
  const seats = preview.getByRole('spinbutton', { name: 'Nombre de places' });
  const participants = preview.getByRole('textbox', { name: 'Nom du participant' });

  await expect(contact).toHaveAttribute('placeholder', 'Exemple Amina Dossou');
  await contact.fill('A');
  await seats.fill('3');
  await preview.getByText('Individuelle', { exact: true }).click();
  await expect(preview.getByRole('radio', { name: 'Individuelle' })).toBeChecked();
  await next.click();
  await expect(preview.getByText('Saisissez au moins deux caractères.')).toBeVisible();

  await contact.fill('Amina Dossou');
  await next.click();
  await expect(preview.getByText('Démonstration', { exact: true })).toBeVisible();
  await expect(preview.getByText('Intéressé', { exact: true })).toBeVisible();
  await expect(preview.getByText('Montant estimé de 25 €')).toBeVisible();
  await expect(participants).toHaveCount(0);

  await back.click();
  await seats.fill('2');
  await preview.getByText('En groupe', { exact: true }).click();
  await expect(preview.getByRole('radio', { name: 'En groupe' })).toBeChecked();
  await next.click();
  await expect(preview.getByText('Montant estimé de 50 €')).toBeVisible();
  await expect(participants).toHaveCount(0);

  await back.click();
  await seats.fill('3');
  await next.click();
  await expect(preview.getByText('Montant estimé de 75 €')).toBeVisible();
  await expect(participants).toHaveCount(1);
  const addParticipant = preview.getByRole('button', { name: 'Ajouter un participant' });
  await addParticipant.click();
  await expect(participants).toHaveCount(2);
  await expect(addParticipant).toBeHidden();

  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

async function verifyCallbackPreview(page: Page) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const telephone = preview.getByRole('textbox', { name: 'Numéro de téléphone' });
  const byTelephone = preview.getByRole('radio', { name: 'Par téléphone' });
  const byEmail = preview.getByRole('radio', { name: 'Par courriel' });
  await expect(telephone).toBeHidden();
  await byTelephone.press('Space');
  await expect(byTelephone).toBeChecked();
  await expect(telephone).toBeVisible();
  await byEmail.press('Space');
  await expect(byEmail).toBeChecked();
  await expect(telephone).toBeHidden();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

async function verifyMatrixPreview(page: Page, rowLabel: string) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const satisfied = preview.getByRole('radio', { name: `ligne ${rowLabel}, colonne Satisfait` });
  const improve = preview.getByRole('radio', { name: `ligne ${rowLabel}, colonne À améliorer` });
  await improve.press('Space');
  await expect(improve).toBeChecked();
  await satisfied.press('Space');
  await expect(improve).not.toBeChecked();
  await expect(satisfied).toBeChecked();
  await preview.getByRole('radio', { name: 'ligne Contenu, colonne À améliorer' }).press('Space');

  const demonstration = preview.getByRole('group', { name: 'ligne Démonstration, colonne Modalités' });
  await demonstration.getByText('Sur place', { exact: true }).click();
  await demonstration.getByText('En ligne', { exact: true }).click();
  await expect(demonstration.getByRole('checkbox', { checked: true })).toHaveCount(2);

  const add = preview.getByRole('button', { name: 'Ajouter du matériel' });
  const remove = preview.getByRole('button', { name: 'Retirer le matériel' });
  const firstArticle = preview.getByRole('textbox', { name: 'ligne 1, colonne Article' });
  const secondArticle = page.getByRole('textbox', { name: 'ligne 2, colonne Article' });
  await firstArticle.fill('Micro');
  await preview.getByRole('spinbutton', { name: 'ligne 1, colonne Quantité' }).fill('2');
  await add.click();
  await expect(add).toBeHidden();
  await secondArticle.fill('Projecteur');
  await preview.getByRole('row').filter({ has: secondArticle }).getByRole('button', { name: 'Retirer le matériel' }).click();
  await expect(secondArticle).toBeHidden();
  await expect(remove).toHaveCount(0);
  await expect(firstArticle).toHaveValue('Micro');
  await preview.getByRole('button', { name: 'Terminer' }).click();
  await expect(preview.getByText('Satisfaction pour l’accueil satisfait', { exact: true })).toBeVisible();
  await expect(preview.getByText('Satisfaction pour le contenu ameliorer', { exact: true })).toBeVisible();
  await expect(preview.getByText('Formats pour la démonstration sur_place,en_ligne', { exact: true })).toBeVisible();
  await expect(preview.getByText('Matériel conservé Micro, quantité 2')).toBeVisible();
  await expect(preview.getByText('Lignes de matériel 1')).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

test('construit Demande de devis et rejoue le parcours après réimport', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  await page.getByRole('button', { name: 'Modifier le titre' }).click();
  const title = page.getByRole('dialog', { name: 'Modifier le titre' }).getByLabel('Titre du formulaire', { exact: true });
  await title.fill('Demande de devis');
  await title.press('Enter');
  const heading = page.getByRole('heading', { level: 1 });
  const history = page.getByRole('group', { name: 'Historique' });
  await expect(heading).toHaveText('Demande de devis');
  await history.getByRole('button', { name: 'Annuler' }).press('Enter');
  await expect(heading).toHaveText('Éditeur de formulaires');
  await history.getByRole('button', { name: 'Rétablir' }).press('Enter');
  await expect(heading).toHaveText('Demande de devis');

  await page.getByLabel('Titre de la page', { exact: true }).fill('Coordonnées');
  await addQuestion(page, 'Texte', 'Nom complet');
  await page.getByLabel('Réponse obligatoire').check();
  await addQuestion(page, 'Choix unique', 'Statut');
  await page.getByLabel('Option 1', { exact: true }).fill('Particulier');
  await page.getByLabel('Option 2', { exact: true }).fill('Entreprise');
  await addQuestion(page, 'Texte long', 'Décrivez votre projet');

  const pages = page.getByRole('navigation', { name: 'Pages du formulaire' });
  await pages.getByRole('button', { name: 'Ajouter une page' }).click();
  await page.getByLabel('Titre de la page', { exact: true }).fill('Projet');
  await pages.getByRole('button', { name: 'Coordonnées' }).click();
  const projectQuestion = page.getByRole('button', { name: 'Décrivez votre projet', exact: true });
  await projectQuestion.click();
  const destination = page.getByRole('combobox', { name: 'Page de destination' });
  await destination.press('p');
  await destination.press('Tab');
  const move = page.getByRole('button', { name: 'Déplacer', exact: true });
  await expect(move).toBeFocused();
  await page.keyboard.press('Enter');
  const projectPage = pages.getByRole('button', { name: 'Projet' });
  await expect(projectPage).toHaveAttribute('aria-current', 'page');
  await expect(projectQuestion).toBeFocused();

  await history.getByRole('button', { name: 'Annuler' }).press('Enter');
  await expect(pages.getByRole('button', { name: 'Coordonnées' })).toHaveAttribute('aria-current', 'page');
  await expect(projectQuestion).toHaveAttribute('aria-pressed', 'true');
  await history.getByRole('button', { name: 'Rétablir' }).press('Enter');
  await expect(projectPage).toHaveAttribute('aria-current', 'page');
  await expect(projectQuestion).toHaveAttribute('aria-pressed', 'true');

  await addQuestion(page, 'Texte', 'Précisez votre activité');
  await page.getByRole('combobox', { name: 'Question source' }).selectOption({ label: 'Statut · Coordonnées' });
  await page.getByRole('combobox', { name: 'Opérateur' }).selectOption({ label: 'est égal à' });
  await page.getByRole('combobox', { name: 'Valeur', exact: true }).selectOption({ label: 'Entreprise' });
  await page.getByRole('button', { name: 'Appliquer la condition' }).click();
  await verifyMobilePreview(page);
  await expect(page.getByRole('button', { name: 'Précisez votre activité', exact: true })).toBeFocused();

  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  await page.reload();
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toMatchObject({
    title: 'Demande de devis',
    pages: [
      { title: 'Coordonnées', elements: [
        { title: 'Nom complet', isRequired: true },
        { title: 'Statut', choices: [{ text: 'Particulier' }, { text: 'Entreprise' }] },
      ] },
      { title: 'Projet', elements: [{ title: 'Décrivez votre projet' }, { title: 'Précisez votre activité' }] },
    ],
  });
  const status = definition.pages[0].elements[1];
  expect(definition.pages[1].elements[1].visibleIf).toBe(`{${status.name}} = '${status.choices[1].value}'`);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await expect(imported.getByRole('heading', { name: 'Éditeur de formulaires', level: 1 })).toBeVisible();
    await confirmImport(imported, path);
    await expect(imported.getByRole('heading', { name: 'Demande de devis', level: 1 })).toBeVisible();
    await verifyMobilePreview(imported);
    expect((await exportForm(imported, testInfo)).definition).toEqual(definition);
  } finally {
    await imported.close();
  }
});

test('rejoue le formulaire du MVP avec le paquet installé et conserve la sauvegarde hôte', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/demande-de-devis.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto('exemple-react/');
  await confirmImport(page, fixture);
  await verifyMobilePreview(page);

  const pages = page.getByRole('navigation', { name: 'Pages du formulaire' });
  await pages.getByRole('button', { name: 'Projet', exact: true }).click();
  await page.getByLabel('Titre de la page', { exact: true }).fill('Votre projet');
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  await page.reload();
  await expect(pages.getByRole('button', { name: 'Votre projet', exact: true })).toBeVisible();
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();

  expected.pages[1].title = 'Votre projet';
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await expect(imported.getByRole('button', { name: 'Votre projet', exact: true })).toBeVisible();
    await verifyMobilePreview(imported);
    expect((await exportForm(imported, testInfo)).definition).toEqual(expected);
  } finally {
    await imported.close();
  }
});

test('conserve les réglages importés et le brouillon après un import invalide', async ({ page }, testInfo) => {
  await page.goto(demo);
  const fixture = 'docs/exemples/proprietes-supplementaires.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await confirmImport(page, fixture);
  await page.getByRole('button', { name: /Nom complet, obligatoire/ }).click();
  await page.getByLabel('Libellé', { exact: true }).fill('Votre nom complet');
  expected.pages[0].elements[0].title = 'Votre nom complet';

  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer le JSON' }).click();
  await (await chooser).setFiles({ name: 'invalide.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toContainText('Le brouillon en cours est intact.');
  expect((await exportForm(page, testInfo)).definition).toEqual(expected);
});

test('préserve le JSON avancé et son comportement après édition et réimport', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  const fixture = 'docs/exemples/inscription-atelier.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await confirmImport(page, fixture);

  const pages = page.getByRole('navigation', { name: 'Pages du formulaire' });
  await pages.getByRole('button', { name: 'Préférences' }).click();
  await expect(page.getByRole('button', { name: 'Choix d’ateliers', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Participants du groupe, panneau répétable' })).toBeVisible();
  await verifyWorkshopPreview(page, 'Nom du contact');

  await pages.getByRole('button', { name: 'Inscription', exact: true }).click();
  await page.getByRole('button', { name: 'Nom du contact, obligatoire' }).click();
  const label = page.getByLabel('Libellé', { exact: true });
  await label.fill('Nom du responsable');

  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(label).toHaveValue('Nom du contact');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(label).toHaveValue('Nom du responsable');

  expected.pages[0].elements[0].title = 'Nom du responsable';
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyWorkshopPreview(imported, 'Nom du responsable');
    expect((await exportForm(imported, testInfo)).definition).toEqual(expected);
  } finally {
    await imported.close();
  }
});

async function verifyAdvancedReleasePreview(page: Page) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const screen = preview.locator('.fq-preview-form');
  const language = preview.getByRole('combobox', { name: 'Langue de l’aperçu' });
  const contact = preview.getByRole('textbox', { name: 'Nom du contact' });
  const preferences = preview.getByRole('radiogroup', { name: 'Workshop preferences', exact: true });
  const participants = preview.getByRole('textbox', { name: 'Participant name' });

  await expect(language).toHaveValue('fr');
  await preview.getByRole('button', { name: 'Mobile' }).click();
  await language.selectOption('en');
  await expect(screen).toHaveCSS('max-width', '390px');
  await contact.fill('Amina Dossou');
  await preview.getByText('Individual', { exact: true }).click();
  await expect(preview.getByText('Total amount €25', { exact: true })).toBeVisible();
  const next = preview.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await expect(preferences).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Complete', exact: true })).toHaveCSS('background-color', 'rgb(15, 118, 110)');
  await expect(participants).toHaveCount(0);

  await preview.getByRole('button', { name: 'Previous', exact: true }).click();
  await preview.getByText('As a group', { exact: true }).click();
  const seats = preview.getByRole('spinbutton', { name: 'Number of seats' });
  await seats.fill('2');
  await seats.press('Tab');
  await expect(preview.getByText('Total amount €50', { exact: true })).toBeVisible();
  await next.click();
  await preferences.getByRole('radio', { name: 'row Demonstration, column Interested' }).press('Space');
  await expect(participants).toHaveCount(1);
  await participants.first().fill('Mariam Dossou');
  await preview.getByRole('button', { name: 'Add a participant' }).click();
  await participants.nth(1).fill('Yann Dossou');

  await preview.getByRole('button', { name: 'Réponses de test', exact: true }).click();
  const answers = preview.getByRole('region', { name: 'Réponses de test' }).locator('pre');
  await expect.poll(async () => JSON.parse(await answers.innerText())).toMatchObject({
    format: 'groupe',
    places: 2,
    montant: 50,
    choix_ateliers: { demo: 'oui' },
    participants: [{ nom: 'Mariam Dossou' }, { nom: 'Yann Dossou' }],
  });
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

test('valide la livraison avancée du paquet installé avant et après réimport du formulaire et du thème', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/inscription-atelier-livraison.json';
  const themeFixture = 'docs/exemples/theme-atelier.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  const expectedTheme = JSON.parse(await readFile(themeFixture, 'utf8'));
  const expression = "iif({format} = 'groupe', {places} * 25, 25)";
  const help = 'Montant total de {montant} €';
  const helpEnglish = 'Total amount €{montant}';
  const color = '#0f766e';
  await page.goto('exemple-react/');
  await confirmImport(page, fixture);

  await page.getByRole('tab', { name: 'Règles', exact: true }).click();
  const rules = page.getByRole('tabpanel', { name: 'Règles', exact: true });
  await rules.getByRole('button', { name: /Condition d’affichage.*Participants du groupe/ }).click();
  const minimum = rules.getByRole('group', { name: 'Critère 2', exact: true }).getByLabel('Valeur', { exact: true });
  await expect(minimum).toHaveValue('3');
  await minimum.fill('2');
  await rules.getByRole('button', { name: 'Appliquer la règle' }).click();
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(minimum).toHaveValue('3');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(minimum).toHaveValue('2');

  await rules.getByRole('button', { name: 'Calculs', exact: true }).click();
  await rules.getByRole('button', { name: 'Nouveau calcul' }).click();
  await rules.getByRole('textbox', { name: 'Nom du calcul' }).fill('montant');
  await rules.getByRole('textbox', { name: 'Expression SurveyJS' }).fill(expression);
  await rules.getByRole('checkbox', { name: 'Inclure dans les réponses' }).check();
  await rules.getByRole('button', { name: 'Appliquer le calcul' }).click();

  await page.getByRole('tab', { name: 'Concepteur', exact: true }).click();
  await page.getByRole('button', { name: 'Nombre de places', exact: true }).click();
  await page.getByRole('textbox', { name: 'Texte d’aide', exact: true }).fill(help);
  await page.getByRole('tab', { name: 'Traductions', exact: true }).click();
  const translations = page.getByRole('tabpanel', { name: 'Traductions', exact: true });
  await translations.getByRole('combobox', { name: 'Langue à modifier' }).selectOption('en');
  await translations.getByRole('combobox', { name: 'Contenu à traduire' }).selectOption('/elements/nom/places');
  await translations.getByRole('textbox', { name: 'Texte d’aide', exact: true }).fill(helpEnglish);

  await page.getByRole('tab', { name: 'Thème', exact: true }).click();
  const theme = page.getByRole('tabpanel', { name: 'Thème', exact: true });
  await theme.locator('input[type="file"]').setInputFiles(themeFixture);
  const primary = theme.getByRole('textbox', { name: 'Couleur principale' });
  await expect(primary).toHaveValue('#7c3aed');
  await primary.fill(color);
  await theme.getByRole('button', { name: 'Appliquer les réglages' }).click();
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  await verifyAdvancedReleasePreview(page);

  const downloading = page.waitForEvent('download');
  await theme.getByRole('button', { name: 'Exporter le thème' }).click();
  const themePath = testInfo.outputPath('theme.json');
  await (await downloading).saveAs(themePath);
  expectedTheme.cssVariables['--sjs2-color-project-brand-600'] = color;
  expect(JSON.parse(await readFile(themePath, 'utf8'))).toEqual(expectedTheme);

  expected.pages[1].elements[1].visibleIf = "{format} = 'groupe' and {places} >= 2";
  expected.calculatedValues = [{ name: 'montant', expression, includeIntoResult: true }];
  expected.pages[0].elements[2].description = { default: help, en: helpEnglish };
  expected.formesquisseTheme = expectedTheme;
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await imported.getByRole('tab', { name: 'Thème', exact: true }).click();
    const importedTheme = imported.getByRole('tabpanel', { name: 'Thème', exact: true });
    const importedPrimary = importedTheme.getByRole('textbox', { name: 'Couleur principale' });
    await expect(importedPrimary).toHaveValue(color);
    await importedTheme.getByRole('button', { name: 'Réinitialiser le thème' }).click();
    await expect(importedPrimary).toBeEmpty();
    await importedTheme.locator('input[type="file"]').setInputFiles(themePath);
    await expect(importedPrimary).toHaveValue(color);
    await verifyAdvancedReleasePreview(imported);
    expect((await exportForm(imported, testInfo)).definition).toEqual(expected);
  } finally {
    await imported.close();
  }
});

test('configure les matrices et retrouve leurs réponses après réimport', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await addQuestion(page, 'Matrice à choix unique', 'Satisfaction');
  await properties.getByRole('button', { name: 'Ajouter une ligne' }).click();
  await properties.getByLabel('Libellé de la ligne 3').fill('Délai');
  await properties.getByRole('button', { name: 'Supprimer la ligne 3' }).click();
  await expect(properties.getByRole('button', { name: 'Ajouter une ligne' })).toBeFocused();
  await properties.getByLabel('Libellé de la colonne 1').fill('Très satisfait');

  await addQuestion(page, 'Matrice à choix multiple', 'Formats');
  const cellType = properties.getByLabel('Type de cellule de la colonne 2');
  await cellType.selectOption('dropdown');
  const options = properties.getByRole('group', { name: 'Options de la colonne 2' });
  await options.getByRole('button', { name: 'Ajouter une option' }).click();
  await options.getByLabel('Libellé de l’option 1').fill('Sur inscription');

  await addQuestion(page, 'Matrice à lignes dynamiques', 'Matériel');
  await properties.getByLabel('Nombre maximal de lignes').fill('2');
  const count = properties.getByLabel('Nombre initial de lignes');
  await count.fill('3');
  await expect(count).toHaveAttribute('aria-invalid', 'true');
  await count.fill('2');
  await expect(count).not.toHaveAttribute('aria-invalid');
  const created = (await exportForm(page, testInfo)).definition.pages[0].elements;
  expect(created[0].columns[0]).toEqual({ value: 'colonne_1', text: 'Très satisfait' });
  expect(created[1].columns[1]).toMatchObject({ cellType: 'dropdown', choices: [{ text: 'Sur inscription' }] });
  expect(created[2]).toMatchObject({ rowCount: 2, maxRowCount: 2 });

  const fixture = 'docs/exemples/matrices.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await confirmImport(page, fixture);
  await verifyMatrixPreview(page, 'Accueil');
  await page.getByRole('button', { name: 'Formats à proposer', exact: true }).click();
  await properties.getByRole('button', { name: 'Supprimer la colonne 1' }).click();
  const blocked = page.getByRole('dialog', { name: 'Supprimer « Modalités » ?' });
  await expect(blocked.getByText(/columns\[2\]\.enableIf/)).toBeVisible();
  await blocked.getByRole('button', { name: 'Fermer' }).click();

  await page.getByRole('button', { name: 'Votre satisfaction', exact: true }).click();
  const row = properties.getByLabel('Libellé de la ligne 1');
  await row.fill('Qualité de l’accueil');
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(row).toHaveValue('Accueil');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  expected.elements[0].rows[0].text = 'Qualité de l’accueil';
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyMatrixPreview(imported, 'Qualité de l’accueil');
  } finally {
    await imported.close();
  }
});

test('configure les cellules et les occurrences calculées puis rejoue le formulaire réimporté', async ({ page }, testInfo) => {
  page.setDefaultTimeout(5000);
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/matrices-panneaux-avances.json');
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const cellSettings = 'Expressions et validations des cellules';

  async function applyExpression(label: string, expression: string, scope: Locator = properties) {
    await scope.getByRole('textbox', { name: label, exact: true }).fill(expression);
    await scope.getByRole('button', { name: 'Appliquer · ' + label, exact: true }).press('Enter');
  }

  await page.getByRole('button', { name: 'Matériel à préparer', exact: true }).click();
  await properties.getByText('Visibilité de la ligne 2', { exact: true }).click();
  await applyExpression('Afficher la ligne 2 si', '{places} >= 2');
  const quantity = properties.getByRole('group', { name: 'Colonne 1', exact: true });
  await quantity.getByText(cellSettings, { exact: true }).press('Enter');
  const visibility = 'Afficher la cellule si';
  await quantity.getByRole('textbox', { name: visibility, exact: true }).fill('{places} >=');
  await expect(quantity.getByRole('button', { name: 'Appliquer · ' + visibility, exact: true })).toBeDisabled();
  await applyExpression(visibility, "{places} >= 2 and {rowName} = 'prioritaire'", quantity);
  await applyExpression('Exiger une réponse dans la cellule si', "{rowName} = 'prioritaire'", quantity);
  await applyExpression('Minimum calculé de la cellule', '{places}', quantity);
  await quantity.getByLabel('Ajouter une validation').selectOption('expression');
  await quantity.getByLabel('La réponse est valide si', { exact: true }).fill('{row.quantite} <= 5');
  await quantity.getByLabel('Message si la réponse est invalide').fill('Prévoyez au plus cinq kits.');
  await quantity.getByRole('button', { name: 'Appliquer la validation' }).press('Enter');

  const format = properties.getByRole('group', { name: 'Colonne 2', exact: true });
  await format.getByText(cellSettings, { exact: true }).click();
  await format.getByLabel('Source des choix de la cellule').selectOption('formats');
  await format.getByLabel('Choix à reprendre dans la cellule').selectOption('selected');

  await page.getByRole('button', { name: 'Badges', exact: true }).click();
  await properties.getByText('Expressions de la matrice', { exact: true }).press('Enter');
  const rowCount = 'Nombre de lignes calculé';
  await properties.getByLabel('Insérer une référence · ' + rowCount).selectOption('places');
  await expect(properties.getByRole('textbox', { name: rowCount, exact: true })).toBeFocused();
  await properties.getByRole('button', { name: 'Appliquer · ' + rowCount, exact: true }).press('Enter');

  const panelCard = page.getByRole('button', { name: 'Participants, panneau répétable', exact: true });
  await panelCard.click();
  await properties.getByText('Expressions des occurrences', { exact: true }).press('Enter');
  await applyExpression('Nombre d’occurrences calculé', '{places}');
  await applyExpression('Afficher une occurrence si', '{panel.masquer} <> true');

  async function verifyPreview(capture = false) {
    await page.getByRole('button', { name: 'Aperçu', exact: true }).press('Enter');
    const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
    const places = preview.getByRole('spinbutton', { name: 'Nombre de places' });
    const table = preview.locator('[data-name="materiel"]');
    const cell = table.getByRole('spinbutton');
    const badges = preview.locator('[data-name="badges"]').getByRole('textbox');
    const names = preview.getByPlaceholder('Prénom et nom');
    await expect(cell).toHaveCount(0);
    await expect(table.getByText('Kit standard')).toHaveCount(0);
    await expect(badges).toHaveCount(1);
    await expect(names).toHaveCount(1);

    await places.fill('2');
    await places.press('Tab');
    await expect(table.getByText('Kit standard')).toBeVisible();
    await expect(cell).toHaveCount(1);
    await expect(badges).toHaveCount(2);
    await expect(names).toHaveCount(2);
    await cell.fill('6');
    await cell.press('Tab');
    await expect(table.getByText('Prévoyez au plus cinq kits.')).toBeVisible();
    await cell.fill('1');
    await expect(cell).toHaveAttribute('min', '2');
    await cell.fill('2');
    await cell.press('Tab');
    await expect(table.getByText('Prévoyez au plus cinq kits.')).toHaveCount(0);
    await preview.getByText('Papier', { exact: true }).click();
    const firstChoice = table.getByRole('combobox').first();
    await firstChoice.press('ArrowDown');
    await expect(preview.getByRole('option', { name: 'Papier', exact: true })).toBeVisible();
    await expect(preview.getByRole('option', { name: 'PDF', exact: true })).toHaveCount(0);
    await firstChoice.press('Enter');

    if (capture) {
      await page.setViewportSize({ width: 1440, height: 1840 });
      await places.click();
      await places.blur();
      await preview.screenshot({ animations: 'disabled', path: testInfo.outputPath('matrices-panneaux-avances.png') });
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    await places.fill('5');
    await places.press('Tab');
    await expect(badges).toHaveCount(3);
    await expect(names).toHaveCount(3);
    await preview.getByRole('switch', { name: 'Masquer ce participant' }).first().press('Space');
    await expect(names).toHaveCount(2);
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).press('Enter');
  }

  await verifyPreview(true);
  await expect(panelCard).toBeFocused();
  const { path, definition } = await exportForm(page, testInfo);
  const [, , matrix, dynamic, panel] = definition.pages[0].elements;
  expect(matrix.rows[0].referenceExterne).toBe('kit-01');
  expect(matrix.rows[1].visibleIf).toBe('{places} >= 2');
  expect(matrix.columns[1]).toMatchObject({ width: '35%', choicesFromQuestion: 'formats', choicesFromQuestionMode: 'selected' });
  expect(dynamic).toMatchObject({ rowCountExpression: '{places}', minRowCount: 1, maxRowCount: 3 });
  expect(panel).toMatchObject({ panelCountExpression: '{places}', minPanelCount: 1, maxPanelCount: 3, templateVisibleIf: '{panel.masquer} <> true' });
  expect(panel.templateElements[0].placeholder).toBe('Prénom et nom');
  await confirmImport(page, path);
  await verifyPreview();
  expect((await exportForm(page, testInfo)).definition).toEqual(definition);
});

test('crée un panneau répétable et valide ses occurrences et sa condition locale', async ({ page }, testInfo) => {
  await page.goto(demo);
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await palette.getByText('Panneau répétable', { exact: true }).click();
  await properties.getByLabel('Titre du panneau', { exact: true }).fill('Contact');
  const minimum = properties.getByLabel('Nombre minimal d’occurrences');
  const initial = properties.getByLabel('Nombre initial d’occurrences');
  const maximum = properties.getByLabel('Nombre maximal d’occurrences');
  const apply = properties.getByRole('button', { name: 'Appliquer les occurrences' });
  await minimum.fill('1');
  await maximum.fill('3');
  await initial.fill('4');
  await expect(apply).toBeDisabled();
  await expect(initial).toHaveAttribute('aria-invalid', 'true');
  await initial.fill('2');
  await apply.click();

  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(initial).toHaveValue('1');
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(initial).toHaveValue('2');

  await addQuestion(page, 'Texte', 'Nom');
  await addQuestion(page, 'Choix unique', 'Canal');
  const channel = await properties.getByLabel('Nom technique').inputValue();
  await properties.getByLabel('Option 1', { exact: true }).fill('Téléphone');
  await properties.getByLabel('Option 2', { exact: true }).fill('Courriel');
  await addQuestion(page, 'Texte', 'Numéro de téléphone');
  await properties.getByLabel('Question source').selectOption(channel);
  await properties.getByRole('combobox', { name: 'Valeur', exact: true }).selectOption({ label: 'Téléphone' });
  await properties.getByRole('button', { name: 'Appliquer la condition' }).click();
  const template = page.getByRole('group', { name: 'Modèle de Contact' });
  await expect(template.getByRole('button', { name: 'Numéro de téléphone' })).toBeVisible();
  await template.getByRole('button', { name: 'Canal', exact: true }).click();
  await properties.getByLabel('Nom technique').fill('mode_contact');
  await properties.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const rename = page.getByRole('dialog', { name: 'Renommer « Canal » ?' });
  await expect(rename.getByText('Numéro de téléphone')).toBeVisible();
  await rename.getByRole('button', { name: 'Renommer la question' }).click();
  const { definition } = await exportForm(page, testInfo);
  expect(definition.pages[0].elements).toMatchObject([{
    type: 'paneldynamic', title: 'Contact', minPanelCount: 1, panelCount: 2, maxPanelCount: 3,
    templateElements: [{ title: 'Nom' }, { name: 'mode_contact' }, { visibleIf: "{panel.mode_contact} = 'option_1'" }],
  }]);

  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const names = preview.getByRole('textbox', { name: 'Nom', exact: true });
  const phone = preview.getByRole('textbox', { name: 'Numéro de téléphone' });
  const add = preview.getByRole('button', { name: 'Ajouter', exact: true });
  const remove = preview.getByRole('button', { name: 'Supprimer', exact: true });
  await expect(names).toHaveCount(2);
  await add.click();
  await expect(names).toHaveCount(3);
  await expect(add).toBeHidden();
  await preview.getByText('Téléphone', { exact: true }).first().click();
  await preview.getByText('Courriel', { exact: true }).nth(1).click();
  await expect(phone).toHaveCount(1);
  await remove.last().click();
  await expect(names).toHaveCount(2);
  await remove.last().click();
  await expect(names).toHaveCount(1);
  await expect(remove).toBeHidden();
});

test('conserve les références d’un modèle répétable en modifiant et réimportant ses champs', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  const fixture = 'docs/exemples/contacts-repetables.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await confirmImport(page, fixture);

  const template = page.getByRole('group', { name: 'Modèle de Contact' });
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await template.getByRole('button', { name: 'Nom, obligatoire' }).click();
  const name = properties.getByLabel('Nom technique');
  await name.fill('nom_complet');
  await properties.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const blocked = page.getByRole('dialog', { name: 'Renommer « Nom » ?' });
  await expect(blocked.getByText(/Contact \(keyName\)/)).toBeVisible();
  await expect(blocked.getByText(/Numéro de téléphone \(requiredIf\)/)).toBeVisible();
  await blocked.getByRole('button', { name: 'Fermer' }).click();
  await expect(name).toHaveValue('nom');

  await properties.getByLabel('Libellé', { exact: true }).fill('Nom complet');
  await properties.getByRole('button', { name: 'Descendre' }).click();
  const [first, second] = expected.elements[0].templateElements;
  first.title = 'Nom complet';
  expected.elements[0].templateElements.splice(0, 2, second, first);

  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);
  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await imported.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = imported.getByRole('dialog', { name: 'Aperçu du formulaire' });
    await preview.getByRole('button', { name: 'Mobile' }).click();
    const names = preview.getByRole('textbox', { name: 'Nom complet' });
    const phone = preview.getByRole('textbox', { name: 'Numéro de téléphone' });
    const add = preview.getByRole('button', { name: 'Ajouter un contact' });
    await expect(names).toHaveCount(1);
    await add.click();
    await add.click();
    await expect(names).toHaveCount(3);
    await expect(add).toBeHidden();
    await preview.getByText('Téléphone', { exact: true }).first().click();
    await preview.getByText('Courriel', { exact: true }).nth(1).click();
    await expect(phone).toHaveCount(1);
  } finally {
    await imported.close();
  }
});

test('applique les validations avancées et conserve leurs règles après export et réimport', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/validations-avancees.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  const rangeError = 'Choisissez cinq places au maximum.';
  await page.goto(demo);
  await confirmImport(page, fixture);

  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const advanced = properties.getByText('Validations avancées', { exact: true });
  const history = page.getByRole('group', { name: 'Historique' });
  const undo = history.getByRole('button', { name: 'Annuler' });
  const redo = history.getByRole('button', { name: 'Rétablir' });

  await page.getByRole('button', { name: 'Nombre de places', exact: true }).click();
  await advanced.click();
  const minimum = properties.getByLabel('Minimum', { exact: true });
  const maximum = properties.getByLabel('Maximum', { exact: true });
  await minimum.fill('8');
  await expect(minimum).toHaveAttribute('aria-invalid', 'true');
  await maximum.fill('9');
  await expect(minimum).not.toHaveAttribute('aria-invalid', 'true');
  await undo.click();
  await expect(minimum).toHaveValue('1');
  await expect(maximum).toHaveValue('5');

  const maxMessage = properties.getByLabel('Message au-dessus du maximum');
  await maxMessage.fill(rangeError);
  await undo.click();
  await expect(maxMessage).toHaveValue(expected.elements[1].maxErrorText);
  await redo.click();
  await expect(maxMessage).toHaveValue(rangeError);
  expected.elements[1].maxErrorText = rangeError;

  await page.getByRole('button', { name: /Nom de l’organisation/ }).click();
  await advanced.click();
  const requirement = properties.getByRole('group', { name: 'Condition d’obligation' });
  await requirement.getByRole('button', { name: 'Retirer la condition d’obligation' }).click();
  await expect(properties.getByRole('checkbox', { name: 'Réponse obligatoire' })).toBeEnabled();
  await requirement.getByLabel('Question qui rend la réponse obligatoire').selectOption('inscription');
  await requirement.getByLabel('Valeur').selectOption('groupe');
  await requirement.getByRole('button', { name: 'Appliquer la condition d’obligation' }).click();
  await expect(properties.getByRole('checkbox', { name: 'Réponse obligatoire' })).toBeDisabled();

  const validators = properties.getByRole('group', { name: 'Longueur et format' });
  await expect(validators.getByRole('button', { name: 'Modifier la validation 2 · Condition de validation' })).toBeVisible();
  await validators.getByRole('button', { name: /Modifier la validation 1/ }).click();
  await validators.getByLabel('Longueur minimale').fill('4');
  await validators.getByLabel('Message si la réponse est invalide').fill('Saisissez entre 4 et 60 caractères.');
  await validators.getByRole('button', { name: 'Appliquer la validation' }).click();
  expected.elements[2].validators[0].minLength = 4;
  expected.elements[2].validators[0].text = 'Saisissez entre 4 et 60 caractères.';

  await page.getByRole('button', { name: 'Code de réservation', exact: true }).click();
  await advanced.click();
  await validators.getByRole('button', { name: /Modifier la validation 1/ }).click();
  await validators.getByRole('button', { name: 'Retirer la validation' }).click();
  await validators.getByLabel('Ajouter une validation').selectOption('regex');
  await validators.getByLabel('Expression régulière', { exact: true }).fill('[');
  await expect(validators.getByText('Cette expression régulière est invalide.')).toBeVisible();
  await expect(validators.getByRole('button', { name: 'Appliquer la validation' })).toBeDisabled();
  await validators.getByLabel('Expression régulière', { exact: true }).fill(expected.elements[3].validators[0].regex);
  await validators.getByLabel('Message si la réponse est invalide').fill(expected.elements[3].validators[0].text);
  await validators.getByRole('button', { name: 'Appliquer la validation' }).click();

  await page.getByRole('button', { name: 'Besoins du groupe', exact: true }).click();
  await advanced.click();
  const enablement = properties.getByRole('group', { name: 'Condition de modification' });
  await enablement.getByRole('button', { name: 'Retirer la condition de modification' }).click();
  await enablement.getByLabel('Question qui autorise la saisie').selectOption('inscription');
  await enablement.getByLabel('Valeur').selectOption('groupe');
  await enablement.getByRole('button', { name: 'Appliquer la condition de modification' }).click();

  await page.getByRole('button', { name: 'Type d’inscription', exact: true }).click();
  await properties.getByLabel('Nom technique').fill('type_inscription');
  await properties.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const rename = page.getByRole('dialog', { name: 'Renommer « Type d’inscription » ?' });
  await expect(rename.getByText('Nom de l’organisation · Condition d’obligation')).toBeVisible();
  await expect(rename.getByText('Besoins du groupe · Condition de modification')).toBeVisible();
  await rename.getByRole('button', { name: 'Renommer la question' }).click();
  expected.elements[0].name = 'type_inscription';
  expected.elements[2].requiredIf = "{type_inscription} = 'groupe'";
  expected.elements[4].enableIf = "{type_inscription} = 'groupe'";

  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);
  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await imported.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = imported.getByRole('dialog', { name: 'Aperçu du formulaire' });
    await preview.getByRole('button', { name: 'Mobile' }).click();
    const finish = preview.getByRole('button', { name: 'Terminer' });
    const places = preview.getByRole('spinbutton', { name: 'Nombre de places' });
    const needs = preview.getByRole('textbox', { name: 'Besoins du groupe' });
    await preview.getByText('Individuelle', { exact: true }).click();
    await expect(needs).not.toBeEditable();
    await places.fill('6');
    await finish.click();
    await expect(preview.getByText(rangeError)).toBeVisible();
    await places.fill('5');
    await finish.click();
    await expect(finish).toBeHidden();

    await preview.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
    await preview.getByText('En groupe', { exact: true }).click();
    await expect(needs).toBeEditable();
    const organization = preview.getByRole('textbox', { name: /Nom de l’organisation/ });
    const code = preview.getByRole('textbox', { name: 'Code de réservation' });
    await finish.click();
    await expect(preview.getByText('Indiquez le nom de votre organisation.')).toBeVisible();
    await organization.fill('ABC');
    await finish.click();
    await expect(preview.getByText('Saisissez entre 4 et 60 caractères.')).toBeVisible();
    await organization.fill('TEST');
    await finish.click();
    await expect(preview.getByText('Saisissez le nom réel de l’organisation.')).toBeVisible();
    await organization.fill('Atelier du Bénin');
    await code.fill('12');
    await finish.click();
    await expect(preview.getByText('Utilisez deux lettres majuscules et trois chiffres.')).toBeVisible();
    await code.fill('AB123');
    await finish.click();
    await expect(finish).toBeHidden();
  } finally {
    await imported.close();
  }
});

test('valide les sélections, les réponses croisées et les sous-champs après réimport', async ({ page }, testInfo) => {
  page.setDefaultTimeout(5000);
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/validation-des-reservations.json');
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const advanced = properties.getByText('Validations avancées', { exact: true });
  const add = (scope = properties) => scope.getByRole('combobox', { name: 'Ajouter une validation', exact: true });
  const apply = (scope = properties) => scope.getByRole('button', { name: 'Appliquer la validation', exact: true });
  const errors = {
    choices: 'Choisissez un seul équipement.',
    cross: 'Le nombre de participants dépasse la capacité.',
    item: 'Saisissez le code RES-123.',
    cell: 'Réservez entre une et trois unités.',
  };

  await page.getByRole('button', { name: 'Équipements, obligatoire', exact: true }).click();
  await advanced.press('Enter');
  await add().selectOption('answercount');
  await properties.getByLabel('Nombre minimal de réponses').fill('2');
  await properties.getByLabel('Nombre maximal de réponses').fill('1');
  await expect(apply()).toBeDisabled();
  await properties.getByLabel('Nombre minimal de réponses').clear();
  await properties.getByLabel('Message si la réponse est invalide').fill(errors.choices);
  await apply().press('Enter');
  await expect(add()).toBeFocused();

  await page.getByRole('button', { name: 'Nombre de participants, obligatoire', exact: true }).click();
  await advanced.press('Enter');
  await add().selectOption('expression');
  const expression = properties.getByRole('textbox', { name: 'La réponse est valide si', exact: true });
  await expression.fill('{participants} <= ');
  await expression.press('End');
  await properties.getByRole('combobox', { name: 'Insérer une référence · La réponse est valide si', exact: true }).selectOption('capacite');
  await expect(expression).toBeFocused();
  await expect(expression).toHaveValue('{participants} <= {capacite}');
  await properties.getByLabel('Message si la réponse est invalide').fill(errors.cross);
  await apply().press('Enter');

  await page.getByRole('button', { name: 'Référence et contact', exact: true }).click();
  const item = properties.getByRole('group', { name: 'Validations de la zone 1', exact: true });
  await add(item).selectOption('expression');
  await item.getByRole('textbox', { name: 'La réponse est valide si', exact: true }).fill("{reference.code} = 'RES-123'");
  await item.getByLabel('Message si la réponse est invalide').fill(errors.item);
  await apply(item).press('Enter');

  await page.getByRole('button', { name: 'Stocks à réserver', exact: true }).click();
  await properties.getByText('Expressions et validations des cellules', { exact: true }).press('Enter');
  const cell = properties.getByRole('group', { name: 'Validations des cellules', exact: true });
  await expect(cell.getByText('Conservée dans le JSON')).toBeVisible();
  await cell.getByRole('button', { name: 'Modifier la validation 1 · Valeur numérique' }).press('Enter');
  await expect(cell.getByRole('textbox', { name: /Message si la réponse est invalide/ })).not.toBeEditable();
  await cell.getByLabel('Valeur maximale').fill('3');
  await apply(cell).press('Enter');

  const { path, definition } = await exportForm(page, testInfo);
  const [equipment, , participants, reference, stock] = definition.elements;
  expect(equipment.validators).toEqual([{ type: 'answercount', maxCount: 1, text: errors.choices }]);
  expect(participants.validators).toEqual([{ type: 'expression', expression: '{participants} <= {capacite}', text: errors.cross }]);
  expect(reference.items[0].validators).toHaveLength(1);
  expect(reference.items[1].referenceExterne).toBe('contact-01');
  expect(stock.columns[0].validators).toEqual([
    { type: 'numeric', minValue: 1, maxValue: 3, text: { default: errors.cell, en: 'Reserve between one and three units.' } },
    { type: 'controle-externe', referenceExterne: 'stock-01' },
  ]);
  await confirmImport(page, path);

  await page.getByRole('button', { name: 'Aperçu', exact: true }).press('Enter');
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const finish = preview.getByRole('button', { name: 'Terminer' });
  const choices = preview.locator('[data-name="equipements"]');
  const search = choices.getByRole('combobox');
  for (const name of ['Micro', 'Écran']) {
    await search.press('ArrowDown');
    await preview.getByRole('option', { name, exact: true }).click();
  }
  await preview.getByRole('spinbutton', { name: 'Nombre de participants' }).fill('12');
  await preview.getByRole('textbox', { name: /Code du dossier/ }).fill('ABC');
  const quantity = preview.locator('[data-name="stocks"] input[type="number"]');
  await quantity.fill('4');
  await finish.click();
  for (const message of Object.values(errors)) await expect(preview.getByText(message, { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1450 });
  await finish.blur();
  await preview.screenshot({ animations: 'disabled', path: testInfo.outputPath('validation-des-reservations.png') });

  await choices.locator('.sd-tagbox-item').filter({ hasText: 'Écran' }).locator('.sd-tagbox-item__clean-button').press('Enter');
  await preview.getByRole('spinbutton', { name: 'Nombre de participants' }).fill('10');
  await preview.getByRole('textbox', { name: /Code du dossier/ }).fill('RES-123');
  await quantity.fill('3');
  await finish.click();
  await expect(finish).toBeHidden();
  await expect(preview.getByText("Merci d'avoir répondu au questionnaire !", { exact: true })).toBeVisible();
});

test('crée une règle ET/OU, vérifie ses branches et retient le renommage après réimport', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/regles-composees.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto(demo);
  await confirmImport(page, fixture);
  await page.getByRole('tab', { name: 'Règles', exact: true }).click();

  const rules = page.getByRole('tabpanel', { name: 'Règles', exact: true });
  await rules.getByLabel('Cible de la règle').selectOption({ label: 'Question · Nom de l’organisation · Inscription › Coordonnées' });
  await rules.getByLabel('Effet').selectOption({ label: 'Afficher' });
  const apply = rules.getByRole('button', { name: 'Appliquer la règle' });
  const criteria = rules.getByRole('group', { name: 'Critères de la règle', exact: true });
  const minimum = criteria.getByRole('group', { name: 'Critère 1', exact: true });
  await minimum.getByLabel('Source de la règle').selectOption('participants');
  await minimum.getByLabel('Opérateur').selectOption('greaterorequal');
  await minimum.getByLabel('Valeur').fill('3');
  await criteria.getByRole('button', { name: 'Ajouter un groupe' }).click();
  await expect(apply).toBeDisabled();

  const group = criteria.getByRole('group', { name: 'Groupe', exact: true });
  await group.getByLabel('Correspondance').selectOption('or');
  const profile = group.getByRole('group', { name: 'Critère 1', exact: true });
  await profile.getByLabel('Source de la règle').selectOption('profil');
  await profile.getByLabel('Valeur').selectOption('groupe');
  const invitation = group.getByRole('group', { name: 'Critère 2', exact: true });
  await invitation.getByLabel('Source de la règle').selectOption('invitation');
  await invitation.getByLabel('Valeur').selectOption('oui');
  await apply.click();

  const rule = rules.getByRole('button', { name: /Condition d’affichage.*Nom de l’organisation/ });
  const history = page.getByRole('group', { name: 'Historique' });
  await expect(rule).toBeVisible();
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(rule).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(rule).toBeVisible();

  await verifyVisitPreview(page);
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByLabel('Nom technique').fill('profil_visite');
  await page.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const rename = page.getByRole('dialog', { name: 'Renommer « Profil » ?' });
  await expect(rename.getByText('Nom de l’organisation')).toBeVisible();
  await rename.getByRole('button', { name: 'Renommer la question' }).click();
  await page.getByRole('tab', { name: 'Règles', exact: true }).click();
  await expect(rules.getByText('{participants}, {profil_visite}, {invitation}', { exact: true })).toBeVisible();

  const { path, definition } = await exportForm(page, testInfo);
  expected.pages[0].elements[0].name = 'profil_visite';
  expected.pages[0].elements[3].elements[0].visibleIf = "{participants} >= 3 and ({profil_visite} = 'groupe' or {invitation} = 'oui')";
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyVisitPreview(imported);
    await imported.setViewportSize({ width: 320, height: 900 });
    await imported.getByRole('tab', { name: 'Règles', exact: true }).click();
    await imported.getByRole('button', { name: /Condition d’affichage.*Nom de l’organisation/ }).click();
    await expect(imported.getByRole('group', { name: 'Groupe', exact: true })).toBeVisible();
    await expect.poll(() => imported.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally {
    await imported.close();
  }
});

async function verifyVisitPreview(page: Page) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  const participants = preview.getByRole('spinbutton', { name: 'Nombre de participants' });
  const organisation = preview.getByRole('textbox', { name: 'Nom de l’organisation' });
  const notes = preview.getByRole('textbox', { name: 'Remarques' });
  await preview.getByText('Individuel', { exact: true }).click();
  await participants.fill('3');
  await preview.getByText('Non', { exact: true }).click();
  await expect(organisation).toBeHidden();
  await expect(notes).not.toBeEditable();
  await preview.getByText('Groupe', { exact: true }).click();
  await expect(organisation).toBeVisible();
  await participants.fill('2');
  await preview.getByText('Oui', { exact: true }).click();
  await expect(organisation).toBeHidden();
  await participants.fill('3');
  await preview.getByText('Individuel', { exact: true }).click();
  await expect(organisation).toBeVisible();
  await expect(notes).toBeEditable();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

test('crée et filtre les règles sur un calcul, une sous-réponse et une occurrence', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/sources-regles.json');
  const rulesTab = page.getByRole('tab', { name: 'Règles', exact: true });
  const rules = page.getByRole('tabpanel', { name: 'Règles', exact: true });
  const source = rules.getByLabel('Source de la règle');
  const apply = rules.getByRole('button', { name: 'Appliquer la règle' });
  const value = rules.getByLabel('Valeur', { exact: true });
  const target = rules.getByLabel('Cible de la règle');
  await rulesTab.click();

  await target.selectOption({ label: 'Question · Adresse de facturation · Page 1' });
  await source.selectOption('prix_total');
  await rules.getByLabel('Opérateur').selectOption('greaterorequal');
  await value.fill('60');
  await apply.click();
  await expect(rules.getByRole('heading', { name: 'Édition de la règle' })).toBeFocused();

  await target.selectOption({ label: 'Question · Numéro de téléphone · Page 1 › Contacts' });
  await source.selectOption('panel.canal');
  await rules.getByRole('combobox', { name: 'Valeur', exact: true }).selectOption('telephone');
  await apply.click();

  await target.selectOption({ label: 'Question · Lieu de retrait · Page 1' });
  await source.selectOption('coordonnees.ville');
  await value.fill('Cotonou');
  await apply.click();

  async function verifyPreview(current: Page) {
    await current.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = current.getByRole('dialog', { name: 'Aperçu du formulaire' });
    const count = preview.getByRole('spinbutton', { name: 'Nombre de participants' });
    const invoice = preview.getByRole('textbox', { name: 'Adresse de facturation' });
    const city = preview.getByRole('textbox', { name: 'Ville' });
    const pickup = preview.getByRole('textbox', { name: 'Lieu de retrait' });
    const phones = preview.getByRole('textbox', { name: 'Numéro de téléphone' });
    const phoneChoices = preview.getByText('Téléphone', { exact: true });
    const emailChoices = preview.getByText('Courriel', { exact: true });
    await count.fill('3');
    await expect(invoice).toBeHidden();
    await count.fill('4');
    await expect(invoice).toBeVisible();
    await city.fill('Porto-Novo');
    await expect(pickup).toBeHidden();
    await city.fill('Cotonou');
    await expect(pickup).toBeVisible();
    await phoneChoices.first().click();
    await emailChoices.last().click();
    await expect(phones).toHaveCount(1);
    await emailChoices.first().click();
    await expect(phones).toHaveCount(0);
    await phoneChoices.last().click();
    await expect(phones).toHaveCount(1);
    await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  }

  await verifyPreview(page);
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('group', { name: 'Modèle de Contacts' }).getByRole('button', { name: 'Canal de contact' }).click();
  await page.getByLabel('Nom technique').fill('mode_contact');
  await page.getByRole('button', { name: 'Vérifier le renommage' }).click();
  await page.getByRole('button', { name: 'Renommer la question', exact: true }).click();
  await rulesTab.click();

  const search = rules.getByLabel('Rechercher une règle');
  await search.fill('ancien_canal');
  await expect(rules.getByText('Aucune règle ne correspond aux filtres.')).toBeVisible();
  await search.fill('mode_contact');
  const phoneRule = rules.getByRole('button', { name: /Condition d’affichage.*Numéro de téléphone/ });
  await expect(phoneRule).toBeVisible();
  await expect(rules.getByText('{panel.mode_contact}', { exact: true })).toBeVisible();
  await rules.getByLabel('Filtrer par action').selectOption('enableIf');
  await expect(phoneRule).toBeHidden();
  await rules.getByLabel('Filtrer par action').selectOption('visibleIf');
  await rules.getByLabel('Filtrer par cible').selectOption({ label: 'Question · Numéro de téléphone · Page 1 › Contacts' });
  await phoneRule.press('Enter');
  await expect(source).toHaveValue('panel.mode_contact');
  await rules.screenshot({ animations: 'disabled', path: testInfo.outputPath('sources-regles.png') });

  const { path } = await exportForm(page, testInfo);
  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyPreview(imported);
    await imported.setViewportSize({ width: 320, height: 900 });
    await imported.getByRole('tab', { name: 'Règles', exact: true }).click();
    await imported.getByRole('button', { name: /Condition d’affichage.*Numéro de téléphone/ }).click();
    await expect.poll(() => imported.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally {
    await imported.close();
  }

  await rules.getByRole('button', { name: 'Calculs', exact: true }).click();
  await rules.getByRole('button', { name: 'prix_total', exact: true }).click();
  await expect(rules.getByRole('button', { name: 'Retirer le calcul' })).toBeDisabled();
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Coordonnées de la réservation' }).click();
  await page.getByRole('button', { name: 'Supprimer la zone 1', exact: true }).click();
  const removal = page.getByRole('dialog', { name: 'Supprimer « Ville » ?' });
  await expect(removal.getByText('Lieu de retrait')).toBeVisible();
  await removal.getByRole('button', { name: 'Supprimer la zone de texte' }).click();
  const { definition } = await exportForm(page, testInfo);
  expect(definition.elements[2].items).toEqual([{ name: 'reference', title: 'Référence interne' }]);
  expect(definition.elements[3]).not.toHaveProperty('visibleIf');
});

test('signale les expressions invalides et les références introuvables dans Règles', async ({ page }, testInfo) => {
  await page.goto(demo);
  const fixture = JSON.parse(await readFile('docs/exemples/regles-composees.json', 'utf8'));
  const [organisation, notes] = fixture.pages[0].elements[3].elements;
  organisation.visibleIf = '{profil} =';
  notes.enableIf = "{ancien_profil} = 'groupe'";
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  await page.getByRole('textbox', { name: 'Document SurveyJS' }).fill(JSON.stringify(fixture));
  await page.getByRole('button', { name: 'Appliquer le JSON' }).click();
  await page.getByRole('tab', { name: 'Règles', exact: true }).click();
  await expect(page.getByText('Expression SurveyJS invalide.')).toBeVisible();
  await expect(page.getByText('Référence introuvable dans le formulaire « ancien_profil ».')).toBeVisible();
  await page.getByRole('button', { name: /Condition de modification.*Remarques/ }).click();
  await page.getByRole('button', { name: 'Modifier dans JSON' }).click();
  await expect(page.getByRole('tab', { name: 'JSON', exact: true })).toBeFocused();
  expect((await exportForm(page, testInfo)).definition).toEqual(fixture);
});

const navigationExample = 'docs/exemples/navigation-declencheurs.json';

async function openTriggers(page: Page) {
  await page.getByRole('tab', { name: 'Règles', exact: true }).click();
  await page.getByRole('button', { name: 'Déclencheurs', exact: true }).click();
  return page.getByRole('tabpanel', { name: 'Règles', exact: true });
}

async function createTrigger(page: Page, action: string, question: string, choice?: string) {
  const editor = await openTriggers(page);
  await editor.getByRole('button', { name: 'Nouveau déclencheur' }).click();
  await editor.getByRole('combobox', { name: 'Action', exact: true }).selectOption(action);
  const criterion = editor.getByRole('group', { name: 'Critère 1', exact: true });
  await criterion.getByRole('combobox', { name: 'Question source' }).selectOption(question);
  if (choice) await criterion.getByRole('combobox', { name: 'Valeur', exact: true }).selectOption(choice);
  return editor;
}

async function verifyNavigationPreview(page: Page) {
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByText('Oui, je participe', { exact: true }).click();
  await expect(preview.getByRole('textbox', { name: 'Adresse électronique' })).toBeVisible();
  await expect(preview.getByText('Une question sur l’atelier ?')).toHaveCount(0);
  await preview.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
  await preview.getByText('Non, je ne participe pas', { exact: true }).click();
  await expect(preview.getByText('Souhaitez-vous participer ?')).toBeVisible();
  await preview.getByRole('button', { name: 'Terminer' }).click();
  await expect(preview.getByText('Votre choix a été enregistré.')).toBeVisible();
  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
}

test('configure un saut et une fin anticipée puis diagnostique une destination supprimée', async ({ page, browser }, testInfo) => {
  const expected = JSON.parse(await readFile(navigationExample, 'utf8'));
  await page.goto(demo);
  await confirmImport(page, navigationExample);
  const editor = await createTrigger(page, 'skip', 'participation', 'oui');
  const apply = editor.getByRole('button', { name: 'Appliquer le déclencheur' });
  await expect(apply).toBeDisabled();
  await editor.getByLabel('Question de destination').selectOption('courriel');
  await apply.click();

  await createTrigger(page, 'complete', 'participation', 'non');
  await apply.click();
  const complete = editor.getByRole('button', { name: /Terminer le formulaire/ });
  const history = page.getByRole('group', { name: 'Historique' });
  await expect(complete).toBeVisible();
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(complete).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(complete).toBeVisible();
  await verifyNavigationPreview(page);

  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Coordonnées', exact: true }).click();
  await page.getByRole('button', { name: 'Adresse électronique, obligatoire', exact: true }).click();
  await page.getByLabel('Nom technique').fill('courriel_atelier');
  await page.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const rename = page.getByRole('dialog', { name: 'Renommer « Adresse électronique » ?' });
  await expect(rename.getByText('Sauter vers une question · Adresse électronique')).toBeVisible();
  await rename.getByRole('button', { name: 'Renommer la question' }).click();

  expected.pages[2].elements[0].name = 'courriel_atelier';
  expected.triggers = [
    { type: 'skip', expression: "{participation} = 'oui'", gotoName: 'courriel_atelier' },
    { type: 'complete', expression: "{participation} = 'non'" },
  ];
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyNavigationPreview(imported);
    await imported.getByRole('button', { name: 'Coordonnées', exact: true }).click();
    await imported.getByRole('button', { name: 'Adresse électronique, obligatoire', exact: true }).click();
    await imported.getByRole('button', { name: 'Supprimer la question' }).click();
    const deletion = imported.getByRole('dialog', { name: 'Supprimer « Adresse électronique » ?' });
    await expect(deletion.getByText('Sauter vers une question · Adresse électronique')).toBeVisible();
    await deletion.getByRole('button', { name: 'Supprimer la question' }).click();

    const rules = await openTriggers(imported);
    const missing = rules.getByText('Destination introuvable « courriel_atelier ».');
    await expect(missing).toBeVisible();
    await rules.getByRole('button', { name: /Sauter vers une question.*courriel_atelier/ }).click();
    await imported.setViewportSize({ width: 320, height: 900 });
    await expect.poll(() => imported.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await rules.getByLabel('Question de destination').selectOption('courriel_contact');
    await rules.getByRole('button', { name: 'Appliquer le déclencheur' }).click();
    await expect(missing).toHaveCount(0);
    await expect(rules.getByRole('button', { name: /Sauter vers une question.*Adresse de contact/ })).toBeVisible();
  } finally {
    await imported.close();
  }
});

test('attribue, copie et calcule des réponses avec les déclencheurs natifs', async ({ page }, testInfo) => {
  const expected = JSON.parse(await readFile(navigationExample, 'utf8'));
  await page.goto(demo);
  await confirmImport(page, navigationExample);
  const editor = await createTrigger(page, 'setvalue', 'participation', 'oui');
  const apply = editor.getByRole('button', { name: 'Appliquer le déclencheur' });
  await editor.getByLabel('Réponse à modifier').selectOption('statut');
  await editor.getByLabel('Format de la valeur').selectOption('json');
  await editor.getByLabel('Valeur à attribuer').fill('Confirmée');
  await expect(editor.getByText('Valeur JSON invalide.')).toBeVisible();
  await expect(apply).toBeDisabled();
  await editor.getByLabel('Format de la valeur').selectOption('text');
  await apply.click();

  await createTrigger(page, 'copyvalue', 'participation', 'oui');
  await editor.getByLabel('Réponse à copier').selectOption('courriel');
  await editor.getByLabel('Réponse à modifier').selectOption('courriel_contact');
  await apply.click();

  await createTrigger(page, 'runexpression', 'places');
  const criterion = editor.getByRole('group', { name: 'Critère 1', exact: true });
  await criterion.getByLabel('Opérateur').selectOption('greater');
  await criterion.getByLabel('Valeur', { exact: true }).fill('0');
  await editor.getByLabel('Réponse pour le résultat').selectOption('places_reservees');
  const runExpression = editor.getByRole('textbox', { name: 'Expression à exécuter', exact: true });
  await runExpression.fill('{places} *');
  await expect(apply).toBeDisabled();
  await runExpression.fill('{places} * 2');
  await apply.click();

  expected.triggers = [
    { type: 'setvalue', expression: "{participation} = 'oui'", setToName: 'statut', setValue: 'Confirmée' },
    { type: 'copyvalue', expression: "{participation} = 'oui'", fromName: 'courriel', setToName: 'courriel_contact' },
    { type: 'runexpression', expression: '{places} > 0', setToName: 'places_reservees', runExpression: '{places} * 2' },
  ];
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);
  await confirmImport(page, path);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByText('Oui, je participe', { exact: true }).click();
  await preview.getByRole('button', { name: 'Suivant' }).click();
  await preview.getByRole('button', { name: 'Suivant' }).click();
  await expect(preview.getByRole('textbox', { name: 'Statut de l’inscription' })).toHaveValue('Confirmée');
  await preview.getByRole('textbox', { name: 'Adresse électronique' }).fill('atelier@example.org');
  await preview.getByRole('spinbutton', { name: 'Nombre de places' }).fill('3');
  await preview.getByRole('spinbutton', { name: 'Nombre de places' }).press('Tab');
  await expect(preview.getByRole('textbox', { name: 'Adresse de contact' })).toHaveValue('atelier@example.org');
  await expect(preview.getByRole('spinbutton', { name: 'Places réservées' })).toHaveValue('6');
});

test('recalcule un texte en aperçu, refuse une boucle et préserve le formulaire après réimport', async ({ page, browser }, testInfo) => {
  const fixture = 'docs/exemples/calculs-texte-dynamique.json';
  const expected = JSON.parse(await readFile(fixture, 'utf8'));
  await page.goto(demo);
  await confirmImport(page, fixture);
  await page.getByRole('tab', { name: 'Règles' }).click();
  const rules = page.getByRole('tabpanel', { name: 'Règles' });
  await rules.getByRole('button', { name: 'Calculs', exact: true }).click();
  await rules.getByRole('button', { name: 'Nouveau calcul' }).click();
  await rules.getByRole('textbox', { name: 'Nom du calcul' }).fill('total');
  const expression = rules.getByRole('textbox', { name: 'Expression SurveyJS' });
  const reference = rules.getByRole('combobox', { name: 'Insérer une référence · Expression SurveyJS' });
  await reference.selectOption('quantite');
  await expression.press('End');
  await expression.pressSequentially(' * ');
  await reference.selectOption('prix');
  await expect(expression).toHaveValue('{quantite} * {prix}');
  await rules.getByRole('checkbox', { name: 'Inclure dans les réponses' }).check();
  const apply = rules.getByRole('button', { name: 'Appliquer le calcul' });
  await apply.click();

  const total = rules.getByRole('button', { name: 'total', exact: true });
  const history = page.getByRole('group', { name: 'Historique' });
  await history.getByRole('button', { name: 'Annuler' }).click();
  await expect(total).toHaveCount(0);
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await expect(total).toBeVisible();

  await rules.getByRole('button', { name: 'Nouveau calcul' }).click();
  await rules.getByRole('textbox', { name: 'Nom du calcul' }).fill('total_ttc');
  await expression.fill('{total} * 1.2');
  await apply.click();
  await total.click();
  await expression.fill('{total_ttc}');
  await expect(rules.getByText(/Dépendance circulaire/)).toBeVisible();
  await expect(apply).toBeDisabled();

  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('button', { name: 'Prix unitaire', exact: true }).click();
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const help = properties.getByRole('textbox', { name: 'Texte d’aide' });
  await help.fill('Total estimé  €');
  await help.press('End');
  await help.press('ArrowLeft');
  await help.press('ArrowLeft');
  await properties.getByRole('combobox', { name: 'Insérer une référence · Texte d’aide' }).selectOption('total');
  await expect(help).toHaveValue('Total estimé {total} €');
  await expect(help).toBeFocused();

  expected.pages[0].elements[1].description = 'Total estimé {total} €';
  expected.calculatedValues = [
    { name: 'total', expression: '{quantite} * {prix}', includeIntoResult: true },
    { name: 'total_ttc', expression: '{total} * 1.2' },
  ];
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(expected);
  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await imported.getByRole('tab', { name: 'Règles' }).click();
    await imported.getByRole('button', { name: 'Calculs', exact: true }).click();
    await imported.getByRole('button', { name: 'total', exact: true }).click();
    await expect(imported.getByRole('button', { name: 'Retirer le calcul' })).toBeDisabled();
    await expect(imported.getByText('Prix unitaire (description)')).toBeVisible();

    await imported.setViewportSize({ width: 320, height: 900 });
    await expect.poll(() => imported.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await imported.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = imported.getByRole('dialog', { name: 'Aperçu du formulaire' });
    const quantity = preview.getByRole('spinbutton', { name: 'Quantité' });
    await quantity.fill('2');
    await preview.getByRole('spinbutton', { name: 'Prix unitaire' }).fill('15');
    await expect(preview.getByText('Total estimé 30 €', { exact: true })).toBeVisible();
    await quantity.fill('3');
    await expect(preview.getByText('Total estimé 45 €', { exact: true })).toBeVisible();
  } finally {
    await imported.close();
  }
});

test('valide le JSON avant de l’appliquer et restaure le brouillon en une annulation', async ({ page, browser }, testInfo) => {
  await page.goto(demo);
  const designer = page.getByRole('tab', { name: 'Concepteur' });
  const settings = page.getByRole('tab', { name: 'Réglages', exact: true });
  const rules = page.getByRole('tab', { name: 'Règles', exact: true });
  const theme = page.getByRole('tab', { name: 'Thème', exact: true });
  const translations = page.getByRole('tab', { name: 'Traductions', exact: true });
  const json = page.getByRole('tab', { name: 'JSON', exact: true });
  const panel = page.getByRole('tabpanel', { name: 'JSON', exact: true });
  const source = panel.getByRole('textbox', { name: 'Document SurveyJS' });
  const apply = panel.getByRole('button', { name: 'Appliquer le JSON' });
  const undo = page.getByRole('group', { name: 'Historique' }).getByRole('button', { name: 'Annuler' });
  const redo = page.getByRole('group', { name: 'Historique' }).getByRole('button', { name: 'Rétablir' });

  await designer.press('ArrowRight');
  await expect(settings).toBeFocused();
  await settings.press('ArrowRight');
  await expect(rules).toBeFocused();
  await rules.press('ArrowRight');
  await expect(theme).toBeFocused();
  await theme.press('ArrowRight');
  await expect(translations).toBeFocused();
  await translations.press('ArrowRight');
  await expect(json).toBeFocused();
  await expect(json).toHaveAttribute('aria-selected', 'true');
  const initial = JSON.parse(await source.inputValue());
  const syntaxError = '{\n  "pages": [],\n}';
  await source.fill(syntaxError);
  await expect(panel.getByRole('status')).toContainText('Erreur de syntaxe');
  await expect(panel.getByRole('status')).toContainText('Ligne 3, colonne 1.');
  await expect(source).toHaveAttribute('aria-invalid', 'true');
  await expect(apply).toBeDisabled();
  await expect(undo).toBeDisabled();

  await json.press('Home');
  await expect(designer).toBeFocused();
  await page.getByRole('textbox', { name: 'Titre de la page' }).fill('Coordonnées initiales');
  await designer.press('End');
  await expect(source).toHaveValue(syntaxError);
  await expect(panel.getByText(/Le brouillon a changé pendant la saisie/)).toBeVisible();
  await source.fill('{"pages":[]}');
  await expect(panel.getByText(/La liste « pages » doit contenir au moins une page/)).toBeVisible();
  await expect(apply).toBeDisabled();

  await panel.getByRole('button', { name: 'Recharger depuis le brouillon' }).click();
  initial.pages[0].title = 'Coordonnées initiales';
  expect(JSON.parse(await source.inputValue())).toEqual(initial);

  const text = await readFile('docs/exemples/demande-de-rappel.json', 'utf8');
  await source.fill(text);
  await expect(apply).toBeEnabled();
  expect((await exportForm(page, testInfo)).definition).toEqual(initial);
  await apply.click();
  await expect(page.getByText('JSON appliqué au brouillon.')).toBeVisible();
  await designer.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Demande de rappel');
  await verifyCallbackPreview(page);

  await undo.click();
  await expect(page.getByRole('textbox', { name: 'Titre de la page' })).toHaveValue('Coordonnées initiales');
  await redo.click();
  const { path, definition } = await exportForm(page, testInfo);
  expect(definition).toEqual(JSON.parse(text));

  const imported = await browser.newPage();
  try {
    await imported.goto(page.url());
    await confirmImport(imported, path);
    await verifyCallbackPreview(imported);
    expect((await exportForm(imported, testInfo)).definition).toEqual(definition);
  } finally {
    await imported.close();
  }
});

test('intègre le paquet et les styles dans un projet React indépendant', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    let failFirstWrite = true;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'exemple-react.formulaire' && failFirstWrite) {
        failFirstWrite = false;
        throw new DOMException('Stockage indisponible', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
  });

  const saveError = page.getByText('Échec de l’enregistrement du brouillon.');
  const retrySave = page.getByRole('button', { name: 'Réessayer' });
  const saved = page.getByText('Brouillon enregistré');
  await page.goto('exemple-react/');
  await expect(page.locator('.fq-editor-layout')).toHaveCSS('display', 'grid');
  await page.getByRole('complementary', { name: 'Types de questions' }).getByText('Texte', { exact: true }).click();
  await expect(saveError).toBeVisible();
  await retrySave.click();
  await expect(saved).toBeVisible();
  await page.getByLabel('Libellé', { exact: true }).fill('Nom dans l’application hôte');
  const question = page.getByRole('button', { name: 'Nom dans l’application hôte', exact: true });
  await expect(question).toBeVisible();
  await page.reload();
  await expect(question).toBeVisible();
  await expect(saved).toBeVisible();

  await question.click();
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'Document SurveyJS' });
  await source.fill((await source.inputValue()).replace('Nom dans l’application hôte', 'Nom modifié en JSON'));
  await page.getByRole('button', { name: 'Appliquer le JSON' }).click();
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await expect(page.getByLabel('Libellé', { exact: true })).toHaveValue('Nom modifié en JSON');
  await expect(saveError).toBeVisible();
  await retrySave.click();
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nom modifié en JSON', exact: true })).toBeVisible();

  await addQuestion(page, 'Matrice à lignes dynamiques', 'Inventaire');
  await page.getByLabel('Libellé de la colonne 2').fill('Quantité');
  await page.reload();
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByRole('button', { name: 'Mobile' }).click();
  const quantity = preview.getByRole('spinbutton', { name: 'ligne 1, colonne Quantité' });
  await quantity.fill('3');
  await expect(quantity).toHaveValue('3');

  await preview.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  await confirmImport(page, 'docs/exemples/contacts-repetables.json');
  await page.getByRole('button', { name: 'Contact, panneau répétable' }).click();
  await page.getByLabel('Nombre maximal d’occurrences').fill('2');
  await page.getByRole('button', { name: 'Appliquer les occurrences' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const addContact = preview.getByRole('button', { name: 'Ajouter un contact' });
  await addContact.click();
  await expect(preview.getByRole('textbox', { name: /^Nom/ })).toHaveCount(2);
  await expect(addContact).toBeHidden();
});

test('filtre les traductions avancées, contrôle le CSV et vérifie le message final et le repli', async ({ page }, testInfo) => {
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/traductions-avancees.json');
  await page.getByRole('tab', { name: 'Traductions', exact: true }).click();
  const translations = page.getByRole('tabpanel', { name: 'Traductions', exact: true });
  await translations.getByRole('combobox', { name: 'Langue à modifier' }).selectOption('en');
  const pageFilter = translations.getByRole('combobox', { name: 'Page', exact: true });
  const group = translations.getByRole('combobox', { name: 'Contenu à traduire' });
  const state = translations.getByRole('combobox', { name: 'État de traduction' });
  await pageFilter.selectOption('form');
  const completion = translations.getByRole('textbox', { name: 'Message de fin (HTML)', exact: true });
  await expect(completion).toHaveAccessibleDescription(/Merci pour votre inscription.*Traduction manquante/);
  await completion.fill('<p>Thank you for registering.</p>');

  await pageFilter.selectOption({ label: 'Page 1 · Votre visite' });
  await group.selectOption('/elements/nom/creneau');
  await state.selectOption('missing');
  await expect(translations.getByRole('textbox', { name: 'Libellé de la question' })).toHaveCount(0);
  const morning = translations.getByRole('textbox', { name: 'Option · matin', exact: true });
  await morning.pressSequentially('Morning');
  await expect(morning).toHaveValue('Morning');
  await expect(morning).toBeFocused();
  await morning.press('Tab');
  await expect(morning).toHaveCount(0);
  await state.selectOption('all');
  await group.selectOption('/elements/nom/consigne');
  await translations.getByRole('textbox', { name: 'Contenu HTML', exact: true }).fill('<p>Arrive ten minutes before the visit.</p>');

  const downloadEvent = page.waitForEvent('download');
  await translations.getByRole('button', { name: 'Exporter le CSV' }).click();
  const download = await downloadEvent;
  const csv = await readFile((await download.path())!, 'utf8');
  const edited = csv.replace('Morning', 'Morning visit');
  const file = { name: 'traductions-avancees.csv', mimeType: 'text/csv', buffer: Buffer.from(edited) };
  const checking = page.waitForEvent('filechooser');
  await translations.getByRole('button', { name: 'Vérifier le CSV' }).click();
  await (await checking).setFiles(file);
  await expect(translations.getByRole('status')).toContainText('CSV valide.');
  await group.selectOption('/elements/nom/creneau');
  await expect(morning).toHaveValue('Morning');
  const importing = page.waitForEvent('filechooser');
  await translations.getByRole('button', { name: 'Importer le CSV' }).click();
  await (await importing).setFiles(file);
  await expect(morning).toHaveValue('Morning visit');

  const { path, definition } = await exportForm(page, testInfo);
  expect(definition.pages[0].elements[1].choices[0]).toEqual({
    value: 'matin', text: { default: 'Le matin', en: 'Morning visit' }, referenceInterne: 'V1',
  });
  await confirmImport(page, path);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByRole('combobox', { name: 'Langue de l’aperçu' }).selectOption('en');
  await expect(preview.getByText('Arrive ten minutes before the visit.')).toBeVisible();
  await preview.getByText('L’après-midi', { exact: true }).click();
  await preview.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(preview.getByPlaceholder('Nom complet')).toBeVisible();
  await preview.getByRole('button', { name: 'Complete', exact: true }).click();
  await expect(preview.getByText('Thank you for registering.')).toBeVisible();
});

test('change la langue, le sens et le style de l’éditeur indépendamment du formulaire', async ({ page }, testInfo) => {
  const original = JSON.parse(await readFile('docs/exemples/traductions-atelier.json', 'utf8'));
  original.formesquisseTheme = { cssVariables: { '--sjs2-color-project-brand-600': '#b45309' } };
  const storageKey = 'formesquisse-builder.demo.draft.v1';
  await page.addInitScript(({ key, schema }) => localStorage.setItem(key, JSON.stringify(schema)),
    { key: storageKey, schema: original });
  await page.goto(demo);

  const editor = page.locator('.fq-editor');
  const host = page.locator('.demo-header');
  const palette = editor.getByRole('complementary', { name: 'Question types' });
  const properties = editor.getByRole('complementary', { name: 'Properties' });
  const respondentName = 'Nom complet';
  await editor.getByRole('button', { name: `${respondentName}, obligatoire` }).click();
  await editor.getByLabel('Libellé', { exact: true }).fill('Nom du participant');
  const edited = await page.evaluate((key) => localStorage.getItem(key), storageKey);

  await page.getByText('Langue et apparence de l’éditeur', { exact: true }).click();
  await page.getByLabel('Langue de l’éditeur').selectOption('en');
  await expect(editor).toHaveAttribute('lang', 'en');
  await expect(editor.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
  await expect(editor.getByLabel('Label', { exact: true })).toHaveValue('Nom du participant');
  await expect(editor.getByRole('button', { name: 'Undo', exact: true })).toHaveAttribute('aria-disabled', 'false');
  await expect(palette.getByText('Text', { exact: true })).toBeVisible();
  const ltrPalette = await palette.boundingBox();
  const ltrProperties = await properties.boundingBox();
  expect(ltrPalette!.x).toBeLessThan(ltrProperties!.x);

  await page.getByLabel('Sens de lecture de l’éditeur').selectOption('rtl');
  await page.getByLabel('Style violet').check();
  await expect(editor.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
  await page.getByLabel('Libellé d’aperçu personnalisé').check();
  await expect(editor).toHaveCSS('direction', 'rtl');
  const rtlPalette = await palette.boundingBox();
  const rtlProperties = await properties.boundingBox();
  expect(rtlPalette!.x).toBeGreaterThan(rtlProperties!.x);
  await expect(palette).toHaveCSS('background-color', 'rgb(247, 240, 255)');
  await expect(host).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  const designer = editor.getByRole('tab', { name: 'Designer', exact: true });
  const settings = editor.getByRole('tab', { name: 'Settings', exact: true });
  await designer.focus();
  await designer.press('ArrowLeft');
  await expect(settings).toBeFocused();
  await expect(settings).toHaveAttribute('aria-selected', 'true');
  await settings.press('ArrowRight');
  await expect(designer).toBeFocused();
  await designer.press('End');
  await expect(editor.getByRole('tab', { name: 'JSON', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(designer).toBeFocused();

  await editor.getByRole('button', { name: 'Test this form', exact: true }).click();
  const preview = editor.getByRole('dialog', { name: 'Form preview' });
  const survey = preview.locator('.sd-root-modern');
  await expect(preview).toHaveCSS('direction', 'rtl');
  await expect(survey).toHaveCSS('direction', 'ltr');
  await expect(survey).toHaveAttribute('lang', 'fr');
  await expect(survey).toHaveCSS('--sjs2-color-project-brand-600', '#b45309');
  await expect(survey.getByText('Nom du participant', { exact: true })).toBeVisible();
  await expect(survey.getByRole('button', { name: 'Terminer' })).toBeVisible();
  await preview.getByRole('button', { name: 'Return to editor' }).click();
  await expect(editor.getByRole('button', { name: 'Nom du participant, required' })).toBeFocused();
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(edited);

  await page.setViewportSize({ width: 390, height: 844 });
  const toolboxToggle = editor.getByRole('button', { name: 'Toolbox', exact: true });
  await toolboxToggle.press('Enter');
  const closeToolbox = palette.getByRole('button', { name: 'Close toolbox' });
  await expect(closeToolbox).toBeFocused();
  await closeToolbox.press('Enter');
  await expect(toolboxToggle).toBeFocused();

  await page.getByLabel('Langue de l’éditeur').selectOption('fr');
  expect((await exportForm(page, testInfo)).definition).toEqual(JSON.parse(edited!));
});

test('extensions de l’hôte, refus atomiques et ordre des événements', async ({ page }, testInfo) => {
  await page.goto('exemple-react/');
  await page.getByLabel('Activer les extensions').check();
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  const boolean = palette.getByText('Oui / Non', { exact: true });
  await boolean.click();
  await expect(page.getByRole('alert')).toContainText('editor · Question');
  await page.getByRole('button', { name: 'Ajouter une page' }).click();
  await boolean.click();
  await page.getByRole('combobox', { name: 'Page de destination' }).selectOption({ label: 'Page 1' });
  await page.getByRole('button', { name: 'Déplacer', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('editor · Question');
  const { definition } = await exportForm(page, testInfo);
  expect(definition.pages[1].elements).toHaveLength(1);
  definition.pages[0].elements = definition.pages[1].elements;
  definition.pages[1].elements = [];
  const text = JSON.stringify(definition);
  const path = testInfo.outputPath('refus.json');
  await writeFile(path, text);
  await confirmImport(page, path);
  await expect(page.getByRole('alert')).toContainText('import · Question');
  const json = page.getByRole('tab', { name: 'JSON', exact: true });
  await json.click();
  const source = page.getByRole('textbox', { name: 'Document SurveyJS' });
  await source.fill(text);
  await page.getByRole('button', { name: 'Appliquer le JSON' }).click();
  await expect(page.getByRole('alert')).toContainText('json · Question');
  await expect(source).toHaveValue(text);
  await page.getByRole('button', { name: 'Marquer la sélection' }).click();
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await page.getByRole('button', { name: 'Réinitialiser les réponses' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Aperçu', exact: true })).toBeFocused();
  await json.press('End');
  const journal = page.getByRole('tab', { name: 'Journal' });
  await expect(journal).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Journal' }).getByRole('listitem')).toHaveText([
    'Modification · editor', 'Sélection · page2', 'Modification · editor', /Sélection · question_/,
    /Repère · question_/, 'Aperçu · 2 page(s)', 'Aperçu · 2 page(s)',
  ]);
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('navigation', { name: 'Pages du formulaire' }).getByRole('button', { name: 'Page 1' }).click();
  await palette.getByText('Texte', { exact: true }).click();
  const required = page.getByRole('checkbox', { name: 'Réponse obligatoire' });
  await required.click();
  await expect(required).not.toBeChecked();
  await expect(page.getByRole('alert')).toContainText('Champ obligatoire');
});

test('applique la politique aux ajouts par fichier et JSON sans perdre l’historique', async ({ page }, testInfo) => {
  await page.goto('exemple-react/');
  await page.getByLabel('Activer les extensions').check();
  const document = (type: string) => JSON.stringify({
    pages: [{ name: 'accueil', elements: [{ type, name: 'accord' }] }],
  });
  const path = testInfo.outputPath('ajout.json');
  await writeFile(path, document('boolean'));
  await confirmImport(page, path);
  await expect(page.getByRole('alert')).toContainText('import · Question');
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'Document SurveyJS' });
  const apply = page.getByRole('button', { name: 'Appliquer le JSON' });
  await source.fill(document('boolean'));
  await apply.click();
  await expect(page.getByRole('alert')).toContainText('json · Question');
  await expect(source).toHaveValue(document('boolean'));
  const history = page.getByRole('group', { name: 'Historique' });
  const undo = history.getByRole('button', { name: 'Annuler' });
  await expect(undo).toBeDisabled();
  await source.fill(document('text'));
  await apply.click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await undo.click();
  await history.getByRole('button', { name: 'Rétablir' }).click();
  await writeFile(path, document('comment'));
  await confirmImport(page, path);
  await page.getByRole('tab', { name: 'Journal' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Journal' }).getByRole('listitem')).toHaveText([
    'Modification · json', 'Sélection · accueil', 'Modification · undo', 'Sélection · page1',
    'Modification · redo', 'Sélection · accueil', 'Modification · import',
  ]);
});

test('réessaie le dernier brouillon au clavier et sauvegarde le thème séparément', async ({ page }, testInfo) => {
  await page.goto(demo + '?mode=sauvegarde');
  const save = page.getByRole('button', { name: 'Enregistrer le brouillon' });
  const theme = page.getByRole('button', { name: 'Enregistrer le thème' });
  const stored = () => page.evaluate(() => localStorage.getItem('formesquisse.demo.save.document'));
  await expect(save).toBeDisabled();
  await addQuestion(page, 'Texte', 'Commune');
  await page.getByLabel('Faire échouer le prochain envoi').check();
  await save.press('Enter');
  const retry = page.getByRole('button', { name: 'Réessayer', exact: true });
  await expect(retry).toBeFocused();
  expect(await stored()).toBeNull();
  await page.screenshot({ path: testInfo.outputPath('pr-52-sauvegarde.png') });
  await page.getByLabel('Libellé', { exact: true }).fill('Commune de résidence');
  await retry.press('Space');
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  const document = await stored();
  expect(document).toContain('Commune de résidence');
  await expect(theme).toBeDisabled();
  await page.getByRole('tab', { name: 'Thème' }).click();
  await page.getByRole('textbox', { name: 'Couleur principale' }).fill('#7c3aed');
  await page.getByRole('button', { name: 'Appliquer les réglages' }).click();
  await expect(save).toBeDisabled();
  await theme.click();
  await expect(page.getByText('Thème enregistré', { exact: true })).toBeVisible();
  expect(await stored()).toBe(document);
  await page.reload();
  await page.getByRole('tab', { name: 'Thème' }).click();
  await expect(page.getByRole('textbox', { name: 'Couleur principale' })).toHaveValue('#7c3aed');
  await page.getByRole('button', { name: 'Réinitialiser le thème' }).click();
  await theme.click();
  await expect(page.getByText('Thème enregistré', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('formesquisse.demo.save.theme'))).toBeNull();
});

test('regroupe les saisies automatiques et ignore une erreur tardive', async ({ page }) => {
  await page.goto(demo + '?mode=sauvegarde');
  await page.getByLabel('Faire échouer le prochain envoi').check();
  await page.getByLabel('Retarder la prochaine réponse').check();
  await page.getByLabel('Automatique (600 ms)').check();
  await addQuestion(page, 'Texte', 'Ancien libellé');
  await expect(page.getByText('Enregistrement en cours…', { exact: true })).toBeVisible();
  const title = page.getByLabel('Libellé', { exact: true });
  await title.fill('Ville');
  await title.fill('Ville de résidence');
  await expect(page.locator('fieldset output')).toHaveText('Brouillon n°2 enregistré');
  await expect(page.locator('fieldset output')).toHaveText('Brouillon n°1 obsolète · Brouillon n°2 enregistré', { timeout: 8000 });
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ville de résidence', { exact: true }).first()).toBeVisible();
});

test('un succès tardif ne masque pas une erreur plus récente', async ({ page }) => {
  await page.goto(demo + '?mode=sauvegarde');
  await addQuestion(page, 'Texte', 'Département');
  const save = page.getByRole('button', { name: 'Enregistrer le brouillon' });
  await page.getByLabel('Retarder la prochaine réponse').check();
  await save.click();
  await page.getByLabel('Libellé', { exact: true }).fill('Département de résidence');
  await page.getByLabel('Faire échouer le prochain envoi').check();
  await save.click();
  await expect(page.locator('fieldset output')).toHaveText('Brouillon n°1 obsolète · Échec du brouillon', { timeout: 8000 });
  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(page.getByText('Brouillon enregistré', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('formesquisse.demo.save.document'))).toContain('Département de résidence');
});

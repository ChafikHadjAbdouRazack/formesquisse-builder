import {
  canTranslate, configureSurveyLocales, fallbackLocale, getSurveyLocales, getTranslationGroups, getTranslationText, isSurveyLocale,
  updateSurveyTranslations,
} from './survey-translations.js';
import type { TranslationField, TranslationUpdate } from './survey-translations.js';
import type { SurveyDraft } from './survey-document.js';

export class TranslationCsvError extends Error {}

const spreadsheetPrefix = /^(?:'|[\t\r\n]|\s*[=+\-@＝＋－＠])/u;

function csvCell(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function exportTranslationCsv(fields: readonly TranslationField[], locales: readonly string[]) {
  const columns = [fallbackLocale, ...locales];
  const rows = fields.map(({ id, value }) => [id, ...columns.map((locale) => {
    const text = getTranslationText(value, locale);
    return spreadsheetPrefix.test(text) ? `'${text}` : text;
  })]);
  return '\uFEFF' + [['champ', ...columns], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function readCsv(source: string) {
  const text = source.replace(/^\uFEFF/, '');
  const delimiter = /^(?:champ|"champ");/.test(text) ? ';' : ',';
  const rows: { cells: string[]; line: number }[] = [];
  let line = 1;
  let rowLine = line;
  let row: string[] = [];
  let field = '';
  let state: 'start' | 'unquoted' | 'quoted' | 'closed' = 'start';

  function endField() {
    row.push(field);
    field = '';
    state = 'start';
  }

  function endRow() {
    endField();
    rows.push({ cells: row, line: rowLine });
    row = [];
  }

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (state === 'quoted') {
      if (character !== '"') {
        field += character;
        if (character === '\n' || (character === '\r' && text[index + 1] !== '\n')) line += 1;
      } else if (text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else state = 'closed';
    } else if (character === delimiter) {
      endField();
    } else if (character === '\r' || character === '\n') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      endRow();
      line += 1;
      rowLine = line;
    } else if (character === '"' && state === 'start') {
      state = 'quoted';
    } else if (character === '"' || state === 'closed') {
      throw new TranslationCsvError(`Guillemets mal placés dans la ligne ${rowLine} du CSV.`);
    } else {
      field += character;
      state = 'unquoted';
    }
  }
  if (state === 'quoted') throw new TranslationCsvError(`Guillemets non fermés dans la ligne ${rowLine} du CSV.`);
  if (row.length || state !== 'start') endRow();
  return rows;
}

export function importTranslationCsv(draft: SurveyDraft, fields: readonly TranslationField[], source: string) {
  const [firstRow, ...rows] = readCsv(source);
  const header = firstRow?.cells;
  if (header?.[0] !== 'champ' || header.length < 2) {
    throw new TranslationCsvError('Le CSV doit commencer par la colonne « champ », suivie des langues à importer.');
  }
  const columns = header.slice(1);
  if (new Set(columns).size !== columns.length || columns.some((code) => code !== fallbackLocale && !isSurveyLocale(code))) {
    throw new TranslationCsvError('L’en-tête du CSV contient un code de langue invalide ou répété.');
  }

  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  const seen = new Set<string>();
  const updates: TranslationUpdate[] = [];
  for (const { cells: [id, ...values], line } of rows) {
    if (!id && values.length === 0) continue;
    const field = fieldsById.get(id);
    if (!field) throw new TranslationCsvError(`Ligne ${line} du CSV, le champ « ${id} » est introuvable dans le formulaire.`);
    if (seen.has(id)) throw new TranslationCsvError(`Ligne ${line} du CSV, le champ « ${id} » est présent plusieurs fois.`);
    if (values.length !== columns.length) throw new TranslationCsvError(`La ligne ${line} du CSV ne contient pas le nombre de colonnes attendu.`);
    seen.add(id);
    values.forEach((value, column) => {
      const locale = columns[column];
      const unprefixed = value.slice(1);
      const text = value.startsWith("'") && spreadsheetPrefix.test(unprefixed) ? unprefixed : value;
      if (text && !canTranslate(field, locale)) {
        throw new TranslationCsvError(`Ligne ${line} du CSV, le texte « ${locale} » utilise un format conservé dans le JSON.`);
      }
      updates.push({ field, locale, text });
    });
  }

  const next = updateSurveyTranslations(draft, updates);
  const translatedFields = next === draft ? fields : getTranslationGroups(next).flatMap((group) => group.fields);
  const currentLocales = getSurveyLocales(next, translatedFields);
  const newLocales = columns.filter((code) => isSurveyLocale(code) && !currentLocales.includes(code));
  return configureSurveyLocales(next, newLocales);
}

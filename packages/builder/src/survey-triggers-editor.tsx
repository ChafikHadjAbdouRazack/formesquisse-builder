import { useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import type { ConditionSource } from './condition-settings.js';
import { createRuleExpression, inspectConditionExpression } from './question-conditions.js';
import type { ConditionScope } from './question-conditions.js';
import { isSurveyObject } from './question-types.js';
import type { SurveyObject } from './question-types.js';
import { RuleCriteria, useRuleCriteria } from './rule-criteria.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { getTriggerType, triggerActions } from './survey-triggers.js';
import type { SurveyTrigger, TriggerAnswer, TriggerReference, TriggerType, getTriggerQuestions } from './survey-triggers.js';

interface TriggerOption {
  name: string;
  label: string;
}

export function SurveyTriggersEditor({ triggers, invalidList, questions, answers, sources, scope, references, version, onChange, onOpenJson }: {
  triggers: SurveyTrigger[];
  invalidList: boolean;
  questions: ReturnType<typeof getTriggerQuestions>;
  answers: TriggerAnswer[];
  sources: ConditionSource[];
  scope: ConditionScope;
  references: SurveyReferenceOptions;
  version: number;
  onChange: (index: number | undefined, definition?: SurveyObject) => void;
  onOpenJson?: () => void;
}) {
  const { t } = useEditorLocalization();
  const [selection, setSelection] = useState<number | 'new'>();
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = typeof selection === 'number' ? triggers[selection] : undefined;
  const editing = selected || selection === 'new';

  function select(next?: typeof selection) {
    setSelection(next);
    heading.current?.focus();
  }

  function save(definition: SurveyObject) {
    onChange(selected?.index, definition);
    select(selected?.index ?? triggers.length);
  }

  function remove() {
    onChange(selected?.index);
    select();
  }

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel">
        <div className="fq-rule-list-heading">
          <h2>{t('Déclencheurs du formulaire')}</h2>
          <button className="fq-editor-button" type="button" disabled={invalidList} onClick={() => select('new')}>
            {t('Nouveau déclencheur')}
          </button>
        </div>
        {triggers.length === 0 && !invalidList && <p className="fq-editor-hint">{t('Aucun déclencheur.')}</p>}
        {invalidList && <p className="fq-field-error">{t('La propriété « triggers » doit contenir une liste.')}</p>}
        {triggers.length > 0 && (
          <ul className="fq-rules-list">
            {triggers.map((trigger) => (
              <li key={trigger.index}>
                <button className="fq-rule-selection" type="button" aria-pressed={selected === trigger} onClick={() => select(trigger.index)}>
                  <strong>{trigger.label}</strong>
                  {trigger.destination?.question?.path && <span>{trigger.destination.question.path}</span>}
                  {typeof trigger.condition?.expression === 'string' && <code>{trigger.condition.expression}</code>}
                </button>
                <TriggerReferenceSummary reference={trigger.destination} />
                <TriggerReferenceSummary reference={trigger.source} />
                {trigger.condition?.invalidSyntax && <p className="fq-field-error">{t('Condition SurveyJS invalide.')}</p>}
                {trigger.result?.invalidSyntax && <p className="fq-field-error">{t('Expression à exécuter invalide.')}</p>}
                {[...new Set([...(trigger.condition?.missingReferences ?? []), ...(trigger.result?.missingReferences ?? [])])].map((name) => (
                  <p className="fq-field-error" key={name}>{t('Référence introuvable dans le formulaire « {0} ».', name)}</p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="fq-editor-panel">
        <h2 ref={heading} tabIndex={-1}>{selected ? t('Édition du déclencheur') : t('Nouveau déclencheur')}</h2>
        {!invalidList && !editing && <p className="fq-editor-hint">{t('Sélectionnez ou ajoutez un déclencheur.')}</p>}
        {(invalidList || (selected && !selected.editable)) && (
          <div className="fq-editor-actions">
            {onOpenJson && <button className="fq-editor-button" type="button" onClick={onOpenJson}>{t('Modifier dans JSON')}</button>}
            {selected?.type && <button className="fq-editor-button fq-editor-danger" type="button" onClick={remove}>{t('Retirer le déclencheur')}</button>}
          </div>
        )}
        {!invalidList && editing && (!selected || selected.editable) && (
          <TriggerForm
            key={JSON.stringify([selection, version, selected?.definition])}
            trigger={selected} questions={questions} answers={answers} sources={sources} scope={scope} references={references}
            onSave={save} onRemove={remove}
          />
        )}
      </section>
    </div>
  );
}

function TriggerReferenceSummary({ reference }: { reference?: TriggerReference }) {
  const { t } = useEditorLocalization();
  if (!reference) return null;
  if (reference.problem) return <p className="fq-field-error">{reference.problem}</p>;
  return (
    <p className="fq-rule-references">
      {reference.property === 'fromName' ? t('Source ') : t('Destination ')}
      {reference.property === 'fromName' && reference.answer && `${reference.answer.title} `}
      <code>{reference.name}</code>
    </p>
  );
}

interface TriggerFields {
  type: TriggerType;
  destination: string;
  source: string;
  value: string;
  format: 'text' | 'json';
  runExpression: string;
}

function initialFields(trigger?: SurveyTrigger): TriggerFields {
  const definition = isSurveyObject(trigger?.definition) ? trigger.definition : undefined;
  const value = definition?.setValue;
  return {
    type: trigger?.type ?? 'skip',
    destination: trigger?.destination?.name ?? '',
    source: trigger?.source?.name ?? '',
    value: typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value, null, 2),
    format: value === undefined || typeof value === 'string' ? 'text' : 'json',
    runExpression: typeof definition?.runExpression === 'string' ? definition.runExpression : '',
  };
}

function readValue({ value, format }: TriggerFields): unknown {
  if (format === 'text') return value;
  try {
    return JSON.parse(value, (_, item: unknown) => {
      if (typeof item === 'number' && !Number.isFinite(item)) throw new RangeError();
      return item;
    });
  } catch {
    return undefined;
  }
}

function getTriggerDefinition(fields: TriggerFields, trigger: SurveyTrigger | undefined, expression: string, value: unknown) {
  const previous = isSurveyObject(trigger?.definition) ? trigger.definition : undefined;
  const sameType = getTriggerType(previous) === fields.type;
  const definition: SurveyObject = { ...previous, type: sameType ? previous?.type : fields.type };
  if (!trigger?.legacyCondition || expression !== trigger.condition?.expression) {
    if (expression || definition.expression === '') definition.expression = expression;
    else delete definition.expression;
    if (trigger?.legacyCondition) {
      delete definition.name;
      delete definition.operator;
      delete definition.value;
    }
  }
  if (previous && !sameType) {
    for (const property of ['gotoName', 'setToName', 'fromName', 'setValue', 'runExpression', 'isVariable', 'copyDisplayValue']) {
      delete definition[property];
    }
  }

  switch (fields.type) {
    case 'skip':
      definition.gotoName = fields.destination;
      break;
    case 'setvalue':
      definition.setToName = fields.destination;
      if (value !== '' || !sameType || Object.hasOwn(definition, 'setValue')) definition.setValue = value;
      break;
    case 'copyvalue':
      definition.fromName = fields.source;
      definition.setToName = fields.destination;
      break;
    case 'runexpression':
      definition.runExpression = fields.runExpression;
      if (fields.destination) definition.setToName = fields.destination;
      else if (definition.setToName !== '') delete definition.setToName;
      break;
  }
  return definition;
}

function TriggerForm({ trigger, questions, answers, sources, scope, references, onSave, onRemove }: {
  trigger?: SurveyTrigger;
  questions: ReturnType<typeof getTriggerQuestions>;
  answers: TriggerAnswer[];
  sources: ConditionSource[];
  scope: ConditionScope;
  references: SurveyReferenceOptions;
  onSave: (definition: SurveyObject) => void;
  onRemove: () => void;
}) {
  const { t } = useEditorLocalization();
  const [fields, setFields] = useState(() => initialFields(trigger));
  const initialExpression = typeof trigger?.condition?.expression === 'string' ? trigger.condition.expression : '';
  const [useExpression, setUseExpression] = useState(Boolean(trigger && !trigger.condition?.editable));
  const [conditionText, setConditionText] = useState(initialExpression);
  const { group, setGroup, expression: guided } = useRuleCriteria(trigger?.condition?.editable, sources);
  const previous = isSurveyObject(trigger?.definition) ? trigger.definition : undefined;
  const saved = trigger?.condition?.editable && createRuleExpression(trigger.condition.editable);
  const destinationOptions = new Map<string, TriggerOption>();
  const sourceOptions = new Map<string, TriggerOption>();

  function add(options: Map<string, TriggerOption>, name: string, title: string, path?: string) {
    const key = name.toLowerCase();
    if (!options.has(key)) options.set(key, { name, label: `${title}${path ? ' · ' + path : ''} (${name})` });
  }

  if (fields.type === 'skip') {
    for (const { name, title, path } of questions) add(destinationOptions, name, title, path);
  } else {
    for (const { name, title, path, writable } of answers) {
      if (writable) add(destinationOptions, name, title, path);
      add(sourceOptions, name, title, path);
    }
  }
  for (const { name, title } of references.answers) add(sourceOptions, name, title);
  for (const name of references.calculations) add(sourceOptions, name, 'Valeur calculée');
  for (const reference of [trigger?.destination, trigger?.source]) {
    if (trigger?.type !== fields.type || !reference || reference.problem) continue;
    const options = reference.property === 'fromName' ? sourceOptions : destinationOptions;
    add(options, reference.name, reference.answer?.title ?? reference.question?.title ?? reference.name, reference.answer?.path);
  }
  const expressionScope = { ...scope, knownReferences: new Set([
    ...scope.knownReferences, ...references.answers.map(({ name }) => name.toLowerCase()),
  ]) };
  const guidedExpression = guided === saved && guided !== undefined ? initialExpression : guided;
  const expression = useExpression ? conditionText.trim() && conditionText : guidedExpression;
  const condition = useExpression && expression ? inspectConditionExpression(expression, expressionScope) : undefined;
  const setValue = fields.type === 'setvalue' ? readValue(fields) : undefined;
  const run = fields.type === 'runexpression' && fields.runExpression.trim()
    ? inspectConditionExpression(fields.runExpression, expressionScope) : undefined;
  const validDestination = fields.type === 'complete' || (fields.type === 'runexpression' && !fields.destination)
    || destinationOptions.has(fields.destination.toLowerCase());
  const valid = validDestination && (fields.type !== 'copyvalue' || sourceOptions.has(fields.source.toLowerCase()))
    && (fields.type !== 'setvalue' || setValue !== undefined) && (fields.type !== 'runexpression' || (run && !run.invalidSyntax));
  const validCondition = expression ? !condition?.invalidSyntax : expression === '' && fields.type === 'copyvalue';
  const definition = valid && validCondition && getTriggerDefinition(fields, trigger, expression ?? '', setValue);
  const destinationLabel = fields.type === 'skip' ? 'Question de destination'
    : fields.type === 'runexpression' ? 'Réponse pour le résultat' : 'Réponse à modifier';

  return (
    <div className="fq-editor-fields">
      <div className="fq-rule-controls">
        <label>
          {t('Action')}
          <select value={fields.type} onChange={(event) => setFields({ ...initialFields(), type: event.target.value as TriggerType })}>
            {Object.entries(triggerActions).map(([type, label]) => <option key={type} value={type}>{t(label)}</option>)}
          </select>
        </label>
        {fields.type !== 'complete' && (
          <TriggerSelect label={destinationLabel} value={fields.destination} options={destinationOptions}
            placeholder={fields.type === 'runexpression' ? t('Aucune réponse') : t('Choisir une question')}
            onChange={(destination) => setFields({ ...fields, destination })} />
        )}
      </div>
      {fields.type === 'complete' && <p className="fq-editor-hint">{t('Le formulaire se termine à la validation de la page lorsque la condition est vraie.')}</p>}
      {fields.type === 'copyvalue' && (
        <TriggerSelect label={t('Réponse à copier')} value={fields.source} options={sourceOptions} placeholder={t('Choisir une question')}
          onChange={(source) => setFields({ ...fields, source })} />
      )}
      {fields.type === 'setvalue' && (
        <>
          <label>
            {t('Format de la valeur')}
            <select value={fields.format} onChange={(event) => setFields({ ...fields, format: event.target.value === 'json' ? 'json' : 'text' })}>
              <option value="text">{t('Texte')}</option>
              <option value="json">{t('JSON')}</option>
            </select>
          </label>
          <label>
            {t('Valeur à attribuer')}
            <textarea rows={2} value={fields.value} aria-invalid={setValue === undefined || undefined}
              placeholder={fields.format === 'json' ? t('Ex. 3, true, ["matin"]') : undefined}
              onChange={(event) => setFields({ ...fields, value: event.target.value })} />
          </label>
          {setValue === undefined && fields.value !== '' && <p className="fq-field-error">{t('Valeur JSON invalide.')}</p>}
        </>
      )}
      {fields.type === 'runexpression' && (
        <>
          <SurveyReferenceField label={t('Expression à exécuter')} rows={2} value={fields.runExpression} references={references}
            invalid={run?.invalidSyntax || undefined} placeholder={t('Ex. {quantite} * 2')}
            onChange={(runExpression) => setFields({ ...fields, runExpression })} />
          <ExpressionDiagnostics inspection={run} error={t('Expression à exécuter invalide.')} />
        </>
      )}
      <label>
        {t('Mode de condition')}
        <select value={useExpression ? 'expression' : 'criteria'} onChange={(event) => {
          const next = event.target.value === 'expression';
          if (next && guidedExpression) setConditionText(guidedExpression);
          setUseExpression(next);
        }}>
          <option value="criteria">{t('Critères guidés')}</option>
          <option value="expression">{t('Expression SurveyJS')}</option>
        </select>
      </label>
      {useExpression ? (
        <>
          <SurveyReferenceField label={t('Expression de déclenchement')} rows={2} value={conditionText} references={references}
            invalid={condition?.invalidSyntax || undefined} onChange={setConditionText} />
          {fields.type === 'copyvalue' && <p className="fq-editor-hint">{t('Laissez le champ vide pour copier sans condition.')}</p>}
          <ExpressionDiagnostics inspection={condition} error={t('Condition SurveyJS invalide.')} />
        </>
      ) : <RuleCriteria group={group} sources={sources} onChange={setGroup} expression={guided} />}
      <div className="fq-editor-actions">
        <button className="fq-editor-button fq-editor-primary" type="button"
          disabled={!definition || JSON.stringify(definition) === JSON.stringify(previous)} onClick={() => definition && onSave(definition)}>
          {t('Appliquer le déclencheur')}
        </button>
        {trigger && <button className="fq-editor-button fq-editor-danger" type="button" onClick={onRemove}>{t('Retirer le déclencheur')}</button>}
      </div>
    </div>
  );
}

function ExpressionDiagnostics({ inspection, error }: {
  inspection?: ReturnType<typeof inspectConditionExpression>;
  error: string;
}) {
  const { t } = useEditorLocalization();
  if (inspection?.invalidSyntax) return <p className="fq-field-error" role="status">{error}</p>;
  return inspection?.missingReferences.map((name) => (
    <p className="fq-field-error" key={name} role="status">{t('Référence à vérifier « {0} ».', name)}</p>
  ));
}

function TriggerSelect({ label, value, options, placeholder, onChange }: {
  label: string;
  value: string;
  options: ReadonlyMap<string, TriggerOption>;
  placeholder: string;
  onChange: (name: string) => void;
}) {
  const { t } = useEditorLocalization();
  const option = options.get(value.toLowerCase());
  return (
    <label>
      {t(label)}
      <select value={option?.name ?? value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t(placeholder)}</option>
        {value && !option && <option value={value} disabled>{value} {t('(introuvable)')}</option>}
        {[...options.values()].map(({ name, label: title }) => <option value={name} key={name}>{title}</option>)}
      </select>
    </label>
  );
}

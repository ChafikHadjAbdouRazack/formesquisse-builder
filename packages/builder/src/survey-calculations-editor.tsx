import { useId, useMemo, useRef, useState } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { inspectSurveyCalculations } from './survey-calculations.js';
import type { getCalculationScope, SurveyCalculation } from './survey-calculations.js';
import type { SurveyObject } from './question-types.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';

export function SurveyCalculationsEditor({
  list, calculations, scope, references, version, getUsages, onChange, onOpenJson,
}: {
  list: unknown;
  calculations: SurveyCalculation[];
  scope: ReturnType<typeof getCalculationScope>;
  references: SurveyReferenceOptions;
  version: number;
  getUsages: (name: string, index: number) => string[];
  onChange: (index: number | undefined, definition?: SurveyObject) => void;
  onOpenJson?: () => void;
}) {
  const { t } = useEditorLocalization();
  const [selection, setSelection] = useState<number | 'new'>();
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = typeof selection === 'number' ? calculations[selection] : undefined;
  const invalidList = list !== undefined && !Array.isArray(list);

  function select(next?: typeof selection) {
    setSelection(next);
    heading.current?.focus();
  }

  return (
    <div className="fq-rules-layout">
      <section className="fq-editor-panel">
        <div className="fq-rule-list-heading">
          <h2>{t('Valeurs calculées')}</h2>
          <button className="fq-editor-button" type="button" disabled={invalidList} onClick={() => select('new')}>
            {t('Nouveau calcul')}
          </button>
        </div>
        {invalidList && <p className="fq-field-error">{t('La propriété « calculatedValues » doit contenir une liste.')}</p>}
        {!invalidList && !calculations.length && <p className="fq-editor-hint">{t('Aucune valeur calculée.')}</p>}
        {calculations.length > 0 && (
          <ul className="fq-rules-list">
            {calculations.map((calculation) => {
              const label = calculation.name || t('Calcul {0}', calculation.index + 1);
              return (
                <li key={calculation.index}>
                  <button
                    className="fq-rule-selection" type="button" aria-label={label} aria-pressed={selected === calculation}
                    onClick={() => select(calculation.index)}
                  >
                    <strong>{label}</strong>
                    {calculation.expression && <code>{calculation.expression}</code>}
                  </button>
                  {calculation.definition ? <CalculationDiagnostics calculation={calculation} /> : (
                    <p className="fq-field-error">{t('Cette entrée doit être un objet JSON.')}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="fq-editor-panel">
        <h2 ref={heading} tabIndex={-1}>{selected ? t('Édition du calcul') : t('Calcul d’une valeur')}</h2>
        {invalidList || (selected && !selected.definition) ? (
          onOpenJson && <button className="fq-editor-button" type="button" onClick={onOpenJson}>{t('Modifier dans JSON')}</button>
        ) : selected || selection === 'new' ? (
          <CalculationForm
            key={JSON.stringify([selection, version, selected?.definition])}
            calculation={selected} list={Array.isArray(list) ? list : []} scope={scope}
            references={references} usages={selected?.name ? getUsages(selected.name, selected.index) : []}
            onSave={(definition) => {
              onChange(selected?.index, definition);
              select(selected?.index ?? calculations.length);
            }}
            onRemove={() => {
              onChange(selected?.index);
              select();
            }}
          />
        ) : (
          <p className="fq-editor-hint">{t('Sélectionnez ou ajoutez un calcul.')}</p>
        )}
      </section>
    </div>
  );
}

function CalculationDiagnostics({ calculation, errors = true }: { calculation: SurveyCalculation; errors?: boolean }) {
  const { t } = useEditorLocalization();
  return (
    <>
      {errors && calculation.nameError && <p className="fq-field-error">{calculation.nameError}</p>}
      {errors && calculation.expressionError && <p className="fq-field-error">{calculation.expressionError}</p>}
      {calculation.missingReferences.length > 0 && (
        <p className="fq-editor-hint">{t('Références absentes du formulaire')} <code>{calculation.missingReferences.join(', ')}</code></p>
      )}
      {calculation.unknownFunctions.length > 0 && (
        <p className="fq-editor-hint">{t('Fonctions non enregistrées')} <code>{calculation.unknownFunctions.join(', ')}</code></p>
      )}
    </>
  );
}

function CalculationForm({ calculation, list, scope, references, usages, onSave, onRemove }: {
  calculation?: SurveyCalculation;
  list: unknown[];
  scope: ReturnType<typeof getCalculationScope>;
  references: SurveyReferenceOptions;
  usages: string[];
  onSave: (definition: SurveyObject) => void;
  onRemove: () => void;
}) {
  const { t } = useEditorLocalization();
  const id = useId();
  const [name, setName] = useState(calculation?.name ?? '');
  const [expression, setExpression] = useState(calculation?.expression ?? '');
  const includeInitially = calculation?.definition?.includeIntoResult === true;
  const [includeIntoResult, setIncludeIntoResult] = useState(includeInitially);
  const technicalName = name.trim();
  const index = calculation?.index ?? list.length;
  const candidate = useMemo(() => {
    const next = [...list];
    next[index] = { name: technicalName, expression };
    return inspectSurveyCalculations(next, scope)[index];
  }, [list, index, technicalName, expression, scope]);
  const nameInUse = Boolean(usages.length && technicalName.toLowerCase() !== calculation?.name.toLowerCase());
  const nameError = nameInUse ? 'Ce calcul est référencé dans le formulaire.' : candidate.nameError;
  const showNameError = Boolean(nameError && (name || calculation));
  const showExpressionError = Boolean(candidate.expressionError && (expression || calculation));
  const changed = !calculation || technicalName !== calculation.name || expression !== calculation.expression || includeIntoResult !== includeInitially;
  const canSave = changed && !nameError && !candidate.expressionError;

  function save() {
    if (!canSave) return;
    const definition = { ...calculation?.definition, name: technicalName, expression };
    onSave(includeIntoResult === includeInitially ? definition : { ...definition, includeIntoResult });
  }

  return (
    <div className="fq-editor-fields">
      <div>
        <label>
          {t('Nom du calcul')}
          <input
            value={name} autoComplete="off" spellCheck={false} onChange={(event) => setName(event.target.value)}
            aria-invalid={showNameError || undefined} aria-describedby={showNameError ? id + '-name' : undefined}
          />
        </label>
        {showNameError && <p className="fq-field-error" id={id + '-name'} role="status">{nameError && t(nameError)}</p>}
      </div>
      <div>
        <SurveyReferenceField
          label={t('Expression SurveyJS')} rows={3} value={expression} onChange={setExpression} placeholder="{quantite} * {prix}"
          references={{ ...references, calculations: references.calculations.filter((name) => name !== calculation?.name) }}
          invalid={showExpressionError || undefined} describedBy={showExpressionError ? id + '-expression' : undefined}
        />
        {showExpressionError && <p className="fq-field-error" id={id + '-expression'} role="status">{candidate.expressionError}</p>}
        <CalculationDiagnostics calculation={candidate} errors={false} />
      </div>
      <label className="fq-required-checkbox">
        <input type="checkbox" checked={includeIntoResult} onChange={(event) => setIncludeIntoResult(event.target.checked)} />
        {t('Inclure dans les réponses')}
      </label>
      {calculation?.definition?.calculateOnComplete === true && (
        <p className="fq-editor-hint">{t('Ce calcul s’exécute à la fin du formulaire.')}</p>
      )}
      {usages.length > 0 && (
        <div className="fq-editor-hint">
          <p>{t('Références à modifier avant de renommer ou de retirer ce calcul')}</p>
          <ul>{usages.map((usage) => <li key={usage}>{usage}</li>)}</ul>
        </div>
      )}
      <div className="fq-editor-actions">
        <button className="fq-editor-button fq-editor-primary" type="button" disabled={!canSave} onClick={save}>
          {t('Appliquer le calcul')}
        </button>
        {calculation && (
          <button className="fq-editor-button fq-editor-danger" type="button" disabled={usages.length > 0} onClick={onRemove}>
            {t('Retirer le calcul')}
          </button>
        )}
      </div>
    </div>
  );
}

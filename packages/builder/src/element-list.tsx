import { useDraggable, useDroppable } from '@dnd-kit/core';
import { memo, useId } from 'react';
import type { ReactNode, Ref } from 'react';
import { useEditorLocalization } from './editor-localization.js';
import { getChoiceText, getChoiceValue, getQuestionTitle, getSurveyText, hasRequiredCondition, isEditableQuestion } from './question-types.js';
import type { Question, SurveyElement } from './question-types.js';
import { isDynamicPanel, isPanel } from './survey-document.js';
import type { Container, ElementEntry, Page, PanelEntry } from './survey-document.js';
import { getContainerId, getElementRows } from './survey-layout.js';
import { QuestionPreview } from './survey-view.js';

interface ElementListSelection {
  selectedId?: number;
  actions?: ReactNode;
  previewQuestions?: SurveyElement[];
  previewCalculations?: unknown;
  previewLocale: string;
  previewTheme: unknown;
  selectedRef: Ref<HTMLButtonElement>;
  readOnly: boolean;
  onSelect: (id: number) => void;
}

export function ElementList({ container, selection }: { container: Container; selection: ElementListSelection }) {
  let index = 0;
  return (
    <div className="fq-question-list" role="list">
      {getElementRows(container.elements).map((row) => (
        <div className="fq-element-line" key={row[0].id}>
          {row.map((entry) => (
            <ElementCard columns={row.length > 1} key={entry.id} entry={entry} index={index++} parentId={getContainerId(container)}
              readOnly={selection.readOnly} onSelect={selection.onSelect}
              selection={isPanel(entry) || entry.id === selection.selectedId ? selection : undefined} />
          ))}
        </div>
      ))}
      {!isPanel(container) && <PageEnd page={container} />}
    </div>
  );
}

function PageEnd({ page }: { page: Page }) {
  const { setNodeRef, isOver } = useDroppable({ id: `end-${page.id}`, data: { insertion: getContainerId(page) } });
  return <div ref={setNodeRef} className="fq-page-end" data-drop-target={isOver || undefined} />;
}

// Only panels and the active card need the changing actions and preview.
const ElementCard = memo(function ElementCard({ columns, entry, index, parentId, selection, readOnly, onSelect }: {
  columns: boolean;
  entry: ElementEntry;
  index: number;
  parentId: string;
  selection?: ElementListSelection;
  readOnly: boolean;
  onSelect: ElementListSelection['onSelect'];
}) {
  const { t } = useEditorLocalization();
  const summaryId = useId();
  const { id, definition } = entry;
  const drag = useDraggable({ id, data: { parentId, index }, disabled: readOnly });
  const drop = useDroppable({ id, data: { moveOnly: true } });
  const before = useDroppable({ id: `before-${id}`, data: { insertion: { anchor: id, side: 'before' } } });
  const after = useDroppable({ id: `after-${id}`, data: { insertion: { anchor: id, side: 'after' } } });
  const origin = drop.active?.data.current;
  const dropPosition = drop.isOver && drop.active?.id !== id
    ? origin?.parentId === parentId && origin.index < index ? 'after' : 'before'
    : undefined;
  const title = getQuestionTitle(definition);
  const description = getSurveyText(definition.description);
  const panel = isPanel(entry);
  const panelLabel = t(isDynamicPanel(entry) ? 'Panneau répétable' : 'Panneau');
  const editable = isEditableQuestion(definition);
  const conditionalRequirement = hasRequiredCondition(definition);
  const required = definition.isRequired === true && !conditionalRequirement;
  const selected = id === selection?.selectedId;
  let label = title;
  if (panel) label = t('{0}, {1}', title, panelLabel.toLowerCase());
  else if (!editable) label = t('{0}, élément en lecture seule', title);
  else if (conditionalRequirement) label = t('{0}, obligatoire sous condition', title);
  else if (required) label = t('{0}, obligatoire', title);

  return (
    <div className="fq-question-slot" data-panel={panel || undefined} role="listitem"
      data-columns={columns || undefined} data-drop-position={before.isOver ? 'before' : after.isOver ? 'after' : undefined}>
      <div className="fq-card-slot" ref={drop.setNodeRef} data-drop-position={dropPosition}>
        <span className="fq-insert-before" ref={before.setNodeRef} />
        <span className="fq-insert-after" ref={after.setNodeRef} />
        <div
          className="fq-question-row"
          ref={drag.setNodeRef}
          data-dragging={drag.isDragging || undefined}
          style={drag.transform ? {
            transform: `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)`,
          } : undefined}
        >
          {!readOnly && (
            <span
              className="fq-drag-handle"
              title={panel ? t('Glisser pour déplacer le panneau') : t('Glisser pour déplacer la question')}
              aria-hidden="true"
              ref={drag.setActivatorNodeRef}
              {...drag.listeners}
            />
          )}
          <div className="fq-question-card" data-selected={selected || undefined}>
            <button
              className="fq-card-select"
              aria-describedby={summaryId}
              type="button"
              ref={selected ? selection.selectedRef : undefined}
              aria-label={label}
              aria-pressed={selected}
              onClick={() => onSelect(id)}
            >
              <span className="fq-question-title">
                {title}
                {required && !panel && <span className="fq-required" aria-hidden="true"> *</span>}
              </span>
            </button>
            <span id={summaryId} className="fq-card-summary">
              {description && <span className="fq-editor-hint">{description}</span>}
              {panel ? <span className="fq-editor-hint">{panelLabel}</span> : editable ? <QuestionSummary question={definition} /> : (
                <span className="fq-editor-hint">
                  {definition.name && definition.name !== title && `${definition.name} · `}{definition.type} {t('· Lecture seule')}
                </span>
              )}
            </span>
            {selected && selection.actions}
          </div>
        </div>
      </div>
      {panel && selection && <PanelContents panel={entry} title={title} selection={selection} />}
      {selected && selection.previewQuestions && (
        <QuestionPreview questions={selection.previewQuestions} calculatedValues={selection.previewCalculations}
          locale={selection.previewLocale} theme={selection.previewTheme} />
      )}
    </div>
  );
});

function PanelContents({ panel, title, selection }: { panel: PanelEntry; title: string; selection: ElementListSelection }) {
  const { t } = useEditorLocalization();
  const { isOver, setNodeRef } = useDroppable({ id: getContainerId(panel) });
  const dynamic = isDynamicPanel(panel);
  return (
    <div className="fq-panel-contents" ref={setNodeRef} data-drop-target={isOver || undefined} role="group" aria-label={dynamic ? t('Modèle de {0}', title) : title}>
      {dynamic && <p className="fq-editor-hint fq-empty-panel">{t('Modèle répété à chaque occurrence')}</p>}
      {panel.elements.length > 0 ? <ElementList container={panel} selection={selection} /> : (
        <p className="fq-editor-hint fq-empty-panel">{selection.readOnly ? t('Ce panneau est vide.')
          : dynamic ? t('Ajoutez une question depuis la palette.')
          : t('Déposez un élément ici ou ajoutez-le depuis la palette.')}</p>
      )}
    </div>
  );
}

function QuestionSummary({ question }: { question: Question }) {
  const { t } = useEditorLocalization();
  if (question.type === 'radiogroup' || question.type === 'checkbox') {
    return (
      <span className="fq-question-options" data-type={question.type} aria-hidden="true">
        {question.choices?.map((choice) => (
          <span className="fq-question-option" key={String(getChoiceValue(choice))}>{getChoiceText(choice)}</span>
        ))}
      </span>
    );
  }

  const type = question.type === 'text' ? question.inputType ?? 'text' : question.type;
  const placeholders: Record<string, string> = {
    text: 'Votre réponse',
    comment: 'Votre réponse sur plusieurs lignes',
    number: 'Saisir un nombre',
    date: 'Choisir une date',
    dropdown: 'Choisir une option',
    boolean: 'Choisir Oui ou Non',
    tagbox: 'Choisir dans la liste',
    slider: 'Ajuster le curseur',
    html: 'Bloc HTML',
    image: 'Image statique',
    expression: 'Résultat calculé',
    filter: 'Filtre d’enregistrements',
    rating: 'Choisir une note',
    ranking: 'Classer les options',
    imagepicker: 'Choisir parmi les images',
    multipletext: 'Renseigner plusieurs zones',
    matrix: 'Choisir une réponse par ligne',
    matrixdropdown: 'Renseigner les cellules des lignes fixes',
    matrixdynamic: 'Renseigner et ajouter des lignes',
    file: 'Choisir un fichier',
    signaturepad: 'Tracer une signature',
  };

  return <span className="fq-question-input" data-type={type} aria-hidden="true">{t(placeholders[type] ?? placeholders.text)}</span>;
}

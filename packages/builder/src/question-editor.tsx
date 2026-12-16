import type { createFormesquisseCollaboration } from './collaboration.js';
import { draftKeys } from './collaboration-structure.js';
import { DndContext, PointerSensor, useDndContext, useDroppable, useSensor } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { lazy, Suspense, useCallback, useImperativeHandle, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties, KeyboardEvent, ReactNode, Ref, RefObject } from 'react';
import { EditorLocalization, useEditorLanguage, useEditorLocalization } from './editor-localization.js';
import type { FormesquisseDestination } from './survey-document.js';
import { ChoiceSettings } from './choice-settings.js';
import { ConditionSettings } from './condition-settings.js';
import { CustomProperties, getPropertyGroups } from './custom-properties.js';
import type { ConditionSource } from './condition-settings.js';
import { createDraftHistory, recordDraftChange, restoreDraft } from './draft-history.js';
import type { EditorSelection, HistoryDirection } from './draft-history.js';
import { describeChange } from './editor-extensions.js';
import type { FormesquisseChange, FormesquisseChangeSource, FormesquisseExtensionContext } from './editor-extensions.js';
import { editorTabs, getFieldTemplates, getPaletteType } from './editor-configuration.js';
import { copyTitle, duplicatePage } from './page-actions.js';
import { detectEditorDrop, PalettePreview, QuestionPalette, type PaletteEntry } from './question-palette.js';
import type {
  FormesquisseEditorConfiguration, FormesquisseEditorProperty, FormesquisseFieldTemplate,
  FormesquissePropertyValue,
} from './editor-configuration.js';
import { CardTitleEdit } from './card-title-edit.js';
import { ElementList } from './element-list.js';
import { ElementActions, ElementLayout, PanelProperties } from './element-settings.js';
import { FormPreview } from './form-preview.js';
import { SurveyLocales } from './survey-view.js';
import { downloadJson } from './json-download.js';
import { containerLayoutProperties, ElementLayoutSettings, PageLayoutSettings } from './layout-settings.js';
import { MatrixSettings } from './matrix-settings.js';
import {
  canReferenceName, createConditionExpression, createRuleExpression, getAffectedConditions, getComparisonName, getConditionOperators, getConditionQuestions,
  questionConditionLabels,
} from './question-conditions.js';
import type { QuestionConditionProperty } from './question-conditions.js';
import { PropertyErrors, SearchableProperties } from './property-search.js';
import { PreservedProperties, QuestionProperties } from './question-fields.js';
import {
  createChoice, createQuestion, createTextItem, getChoiceText, getChoiceValue, getQuestionTitle, getSurveyText, isChoiceQuestion, isDisplayElement,
  hasRequiredCondition, titleEditor, isEditableQuestion, isEditableText, isMatrixQuestion, panelTypes, questionTypes,
} from './question-types.js';
import { NativeQuestionSettings } from './native-question-settings.js';
import type { Choice, ChoiceQuestion, ChoiceValue, MatrixQuestion, Question, QuestionType, SurveyElement, SurveyObject, TextItem } from './question-types.js';
import {
  SurveyImportError, createElementEntry, describeSurveyDocument, emptyDraft, getElementNames, getPageTitle,
  isDynamicPanel, isPanel, parseSurveyDocument, splitSurveyDocument, surveyThemeKey, toSurveySchema,
} from './survey-document.js';
import type { Container, ElementEntry, Page, PanelEntry, SurveyDraft } from './survey-document.js';
import { canInsertReference, getCalculationScope, inspectSurveyCalculations } from './survey-calculations.js';
import { SurveyCalculationsEditor } from './survey-calculations-editor.js';
import { remapEndings, renamableEndings } from './survey-endings.js';
import { SurveyCompatibility } from './survey-compatibility.js';
import { getAffectedPreservedExpressions, getCalculationUsages, inspectPreservedExpressions, inspectSurveyConditions } from './survey-expressions.js';
import { SurveyJsonEditor } from './survey-json-editor.js';
import { SurveyReferenceField } from './survey-reference-field.js';
import type { SurveyReferenceOptions } from './survey-reference-field.js';
import { SurveyRulesEditor } from './survey-rules-editor.js';
import type { RuleSelection } from './survey-rules-editor.js';
import { getMemberComparisons } from './survey-rule-sources.js';
import { applySettings, PageNavigationSettings, pageNavigationProperties, SurveySettings } from './survey-settings.js';
import { EditorSave } from './editor-save.js';
import type { FormesquissePersistence } from './editor-save.js';
import type { FormesquisseTheme } from './survey-theme.js';
import { getOpeningLocale, getSurveyLocales, getTranslationGroups, localeLabel } from './survey-translations.js';
import { canMoveInto, getContainerId, getContainerPath, getPaletteInsertion, getSurveyLayout, mapSurveyContainers, moveSurveyElement } from './survey-layout.js';
import type { ContainerLocation, ElementLocation } from './survey-layout.js';
import { getAffectedTriggers, getTriggerAnswers, getTriggerQuestions, getTriggerVariableNames, hasUneditableTriggerReference, inspectSurveyTriggers, renameTriggerQuestions } from './survey-triggers.js';
import type { SurveyTrigger } from './survey-triggers.js';
import { SurveyTriggersEditor } from './survey-triggers-editor.js';
import { ValidationSettings } from './validation-settings.js';

type AffectedConditions = ReturnType<typeof getAffectedConditions>;
type SidePanelName = 'palette' | 'properties';
type PanelType = keyof typeof panelTypes;

export type FormesquisseSaveStatus =
  | { state: 'saving' | 'saved' }
  | { state: 'error'; message?: string; onRetry: () => void };

const SurveyThemeEditor = lazy(async () => ({ default: (await import('./survey-theme-editor.js')).SurveyThemeEditor }));
const SurveyTranslationsEditor = lazy(async () => ({ default: (await import('./survey-translations-editor.js')).SurveyTranslationsEditor }));

export interface FormesquisseLocation {
  page: string;
  path: string[];
}

export interface FormesquisseNavigation {
  join(location: FormesquisseLocation): boolean;
}

export interface QuestionEditorProps {
  sessionHistory?: Pick<ReturnType<typeof createFormesquisseCollaboration>, 'structure' | 'canChangeHistory' | 'changeHistory'>;
  onSessionEdit?: (document: SurveyObject, previousIndices: number[], group?: number) => void;
  navigationRef?: Ref<FormesquisseNavigation>;
  onLocationChange?: (location: FormesquisseLocation | null) => void;
  destinations?: readonly FormesquisseDestination[];
  document?: SurveyObject;
  /** Keep designer focus on independent updates to the same document. */
  preserveSelection?: boolean;
  onChange?: (document: SurveyObject) => void;
  saveStatus?: FormesquisseSaveStatus;
  persistence?: FormesquissePersistence;
  configuration?: FormesquisseEditorConfiguration;
}

interface DraftChange {
  selection?: EditorSelection;
  fromInput?: boolean;
  properties?: SurveyObject;
}

interface PendingChange {
  title: string;
  description?: string;
  affected: AffectedConditions;
  preserved?: string[];
  renameEndings?: string[];
  triggers?: SurveyTrigger[];
  label: string;
  destructive?: boolean;
  confirm: () => void;
  cancel?: () => void;
}

interface RuleChange {
  target: SurveyObject;
  property: QuestionConditionProperty;
  expression?: string;
}

function applySurveyChanges(
  pages: Page[],
  rules: RuleChange[],
  elements: ReadonlyMap<SurveyElement, SurveyElement | undefined> = new Map(),
) {
  const byTarget = new Map<SurveyObject, RuleChange[]>();
  for (const rule of rules) {
    const changes = byTarget.get(rule.target);
    if (changes) changes.push(rule);
    else byTarget.set(rule.target, [rule]);
  }

  function applyRules<T extends SurveyObject>(definition: T, original: SurveyObject = definition): T {
    const changes = byTarget.get(original);
    if (!changes) return definition;
    const next = { ...definition };
    const properties: SurveyObject = next;
    for (const { property, expression } of changes) {
      if (expression === undefined) delete properties[property];
      else properties[property] = expression;
    }
    return next;
  }

  return mapSurveyContainers(pages, (container) => container.elements.flatMap((entry) => {
    const original = entry.definition;
    const updated = elements.has(original) ? elements.get(original) : original;
    if (!updated) return [];
    const definition = applyRules(updated, original);
    return definition === original ? [entry] : [{ ...entry, definition }];
  })).map((page) => {
    const properties = applyRules(page.properties);
    return page.properties === properties ? page : { ...page, properties };
  });
}

function createEditorSource(document: SurveyObject | undefined, version = 0) {
  const initialDraft = document === undefined ? emptyDraft : parseSurveyDocument(JSON.stringify(document));
  return {
    receivedDocument: document,
    currentDocument: document,
    initialDraft, currentDraft: initialDraft,
    version,
  };
}

function structure(draft: SurveyDraft) {
  return JSON.stringify(getSurveyLayout(draft.pages).containers.map(({ container }) => [
    container.id, 'properties' in container ? container.properties.name : container.definition.name,
    container.elements.map(({ id, definition }) => [id, definition.type, definition.name]),
  ]));
}

export function QuestionEditor({ destinations, document, preserveSelection, sessionHistory, navigationRef, onLocationChange, onSessionEdit, onChange, saveStatus, persistence, configuration }: QuestionEditorProps) {
  const [source, setSource] = useState(() => createEditorSource(document));

  if (document !== source.receivedDocument) {
    const matchesDraft = document === source.currentDocument
      || JSON.stringify(document) === JSON.stringify(source.currentDocument);
    if (matchesDraft) setSource({ ...source, receivedDocument: document });
    else {
      const next = createEditorSource(document, source.version + 1);
      if (sessionHistory || preserveSelection && structure(source.currentDraft) === structure(next.initialDraft)) {
        next.version = source.version;
      }
      setSource(next);
    }
  }

  const language = useEditorLanguage(configuration?.locale, configuration?.messages);

  return (
    <EditorLocalization.Provider value={language}>
      <DraftEditor
        key={source.version}
        sessionHistory={sessionHistory}
        onAccepted={onChange}
        navigationRef={navigationRef}
        onLocationChange={onLocationChange}
        initialDraft={source.initialDraft}
        destinations={destinations}
        saveStatus={saveStatus}
        persistence={persistence}
        configuration={configuration}
        onChange={(currentDocument, currentDraft, group) => {
          setSource((previous) => ({ ...previous, currentDocument, currentDraft }));
          if (onSessionEdit) {
            const previous = new Map(draftKeys(source.currentDraft).map((key, index) => [key, index]));
            onSessionEdit(currentDocument, draftKeys(currentDraft).map(key => previous.get(key) ?? -1), group);
          }
          onChange?.(currentDocument);
        }}
      />
    </EditorLocalization.Provider>
  );
}

function DraftEditor({
  initialDraft, sessionHistory, onAccepted, navigationRef, onLocationChange, onChange, saveStatus, persistence, destinations, configuration = {},
}: Omit<QuestionEditorProps, 'document' | 'onChange'> & {
  initialDraft: SurveyDraft;
  onAccepted?: QuestionEditorProps['onChange'];
  onChange: (document: SurveyObject, draft: SurveyDraft, group?: number) => void;
}) {
  const { locale, t } = useEditorLocalization();
  const [changing, setChanging] = useState(false);
  const headingId = useId();
  const {
    readOnly: configuredReadOnly = false, tabs, paletteTypes, palette, designerProperties, fieldTemplates, direction = 'ltr', appearance, designer,
  } = configuration;
  const readOnly = configuredReadOnly || changing;
  const paletteVisibility = designer?.palette ?? 'auto';
  const propertiesVisibility = designer?.properties ?? 'auto';
  const editorStyle = appearance && {
    '--fq-accent': appearance.accentColor,
    '--fq-accent-hover': appearance.accentColor && 'color-mix(in srgb, var(--fq-accent), #000 15%)',
    '--fq-accent-text': appearance.accentTextColor,
    '--fq-ink': appearance.textColor,
    '--fq-line': appearance.borderColor,
    '--fq-panel-background': appearance.panelBackground,
    '--fq-workspace-background': appearance.panelBackground && 'color-mix(in srgb, var(--fq-panel-background), #fff 40%)',
    '--fq-panel-radius': appearance.panelRadius,
  } as CSSProperties;
  const { extensions } = configuration;
  const customTabs = extensions?.tabs?.map((tab) => ({ ...tab, name: 'host-' + encodeURIComponent(tab.id) })) ?? [];
  const visibleTabs = [...editorTabs.filter(({ name }) => !tabs || tabs.includes(name)), ...customTabs];
  const showTab = (tab: string) => visibleTabs.some(({ name }) => name === tab);
  const showProperty = (property: FormesquisseEditorProperty) => !designerProperties || designerProperties.includes(property);
  const propertyGroups = showProperty('customProperties') ? configuration.propertyGroups : undefined;
  const showType = (type: string) => !paletteTypes || paletteTypes.includes(type);
  const questionPalette = (Object.keys(questionTypes) as QuestionType[]).filter(showType);
  const panelPalette = (Object.keys(panelTypes) as PanelType[]).filter(showType);
  const templates = useMemo(() => getFieldTemplates({ fieldTemplates, paletteTypes }), [fieldTemplates, paletteTypes]);
  const hasPalette = paletteVisibility !== 'hidden' && (questionPalette.length > 0 || panelPalette.length > 0 || templates.length > 0);
  const advancedConditions = (['requiredIf', 'enableIf'] as const).filter(showProperty);
  const editSession = useMemo(() => ({ readOnly }), [readOnly]);
  const currentEditSession = useRef<typeof editSession | undefined>(editSession);
  const [history, renderHistory] = useState(() => createDraftHistory(initialDraft));
  const { draft, document: currentDocument, selection } = history.current;
  const { pages } = draft;
  const { containers, elements } = useMemo(() => getSurveyLayout(pages), [pages]);
  const inputGroup = useRef(0);
  const reportedDocument = useRef(currentDocument);
  const [fieldsVersion, setFieldsVersion] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [requestedTab, setActiveTab] = useState<string | undefined>(visibleTabs[0]?.name);
  const activeTab = requestedTab && showTab(requestedTab) ? requestedTab : visibleTabs[0]?.name;
  if (requestedTab !== activeTab) setActiveTab(activeTab);
  const [ruleView, setRuleView] = useState<'conditions' | 'triggers' | 'calculations'>('conditions');
  const [ruleSelection, setRuleSelection] = useState<RuleSelection>();
  const [pendingChange, setPendingChange] = useState<PendingChange>();
  const [openPanel, setOpenPanel] = useState<SidePanelName>();
  const [preview, setPreview] = useState<{ schema: SurveyObject; locales: string[] }>();
  const [jsonFeedback, setJsonFeedback] = useState<{ message: string; error?: boolean }>();
  const nextPageNumber = useRef(initialDraft.pages.length + 1);
  const nextElementNumber = useRef(elements.length + 1);
  const pageTitleInput = useRef<HTMLInputElement>(null);
  const selectedCard = useRef<HTMLButtonElement>(null);
  const changeDialog = useRef<HTMLDialogElement>(null);
  const paletteToggle = useRef<HTMLButtonElement>(null);
  const propertiesToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const paletteClose = useRef<HTMLButtonElement>(null);
  const propertiesClose = useRef<HTMLButtonElement>(null);
  const [wide, setWide] = useState(false);
  const [collapsed, setCollapsed] = useState({ palette: false, properties: false });

  // Read the container query so embedded editors follow their host, even at browser zoom.
  useLayoutEffect(() => {
    const bar = header.current!;
    const editor = bar.parentElement!;
    let previous: boolean | undefined;
    const measure = () => {
      const next = getComputedStyle(bar).getPropertyValue('--fq-wide').trim() === '1';
      if (previous === next) return;
      previous = next;
      setWide(next);
      returnPosition.current = undefined;
      // Keep the focused input visible when zoom changes the number of columns.
      const focused = editor.ownerDocument.activeElement;
      const panel = focused?.closest<HTMLElement>('.fq-editor-side-panel');
      if (!panel || !editor.contains(panel)) return;
      const name = panel.dataset.placement;
      if (name !== 'palette' && name !== 'properties') return;
      if (next) setCollapsed(state => ({ ...state, [name]: false }));
      else setOpenPanel(name);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(editor);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const focused = header.current?.parentElement?.querySelector('.fq-editor-side-panel :focus');
    focused?.scrollIntoView({ block: 'center' });
  }, [wide]);

  const previewButton = useRef<HTMLButtonElement>(null);
  const editorTabList = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const importAttempt = useRef(0);
  const pendingFocus = useRef<'page' | 'element' | 'form' | SidePanelName | 'preview'>(null);
  // A virtual keyboard can shrink and pan the visual viewport without
  // changing the editor width or the layout viewport.
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const editor = header.current?.parentElement;
    if (wide || !viewport || !editor) return;
    const align = () => {
      editor.style.setProperty('--fq-viewport-top', `${viewport.offsetTop}px`);
    };
    const resize = () => {
      align();
      const field = editor.querySelector<HTMLElement>('.fq-editor-layout :is(input, textarea, select):focus');
      if (!field) return;
      const rect = field.getBoundingClientRect();
      const bar = editor.querySelector('.fq-compact-navigation')?.clientHeight ?? 0;
      if (rect.bottom > viewport.offsetTop + viewport.height || rect.top < viewport.offsetTop + bar) {
        window.scrollBy({ top: rect.top - viewport.offsetTop - (viewport.height + bar - rect.height) / 2 });
      }
    };
    align();
    viewport.addEventListener('scroll', align);
    viewport.addEventListener('resize', resize);
    return () => {
      viewport.removeEventListener('scroll', align);
      viewport.removeEventListener('resize', resize);
      editor.style.removeProperty('--fq-viewport-top');
    };
  }, [wide]);

  const formPage = useRef<HTMLElement>(null);
  const returnPosition = useRef<{ target: HTMLElement; top: number } | undefined>(undefined);
  const restorePosition = useRef(false);
  const paletteId = `${headingId}-palette`;
  const propertiesId = `${headingId}-properties`;
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 6 } });
  const page = pages.find(({ id }) => id === selection.pageId) ?? pages[0];
  const [hoverPage, setHoverPage] = useState<number>();
  const displayedPage = pages.find(current => current.id === hoverPage) ?? page;
  const dragSource = useRef<HTMLElement | null>(null);
  const dragTarget = useRef<DragEndEvent['over']>(null);
  const selected = elements.find(({ entry }) => entry.id === selection.elementId);
  const selectedDefinition = selected?.entry.definition;
  const designerGroups = getPropertyGroups(propertyGroups, selectedDefinition ? { type: selectedDefinition.type } : 'page');
  const customPropertyNames = new Set(designerGroups.flatMap(({ properties }) => properties.map(({ name }) => name)));
  const selectedPanel = selected && isPanel(selected.entry) ? selected.entry : undefined;
  const selectedTemplate = selected?.parent.templates.at(-1);
  const insertInto = selectedPanel ?? selected?.parent.container ?? page;
  const editableQuestion = selectedDefinition && isEditableQuestion(selectedDefinition) ? selectedDefinition : undefined;
  const { conditions, targets: ruleTargets, globalScope, scopesByTemplate } = useMemo(() => inspectSurveyConditions(draft, elements), [draft, elements]);
  const triggerList = draft.properties.triggers;
  const triggerQuestions = useMemo(() => getTriggerQuestions(ruleTargets), [ruleTargets]);
  const triggerAnswers = useMemo(() => getTriggerAnswers(triggerQuestions, elements), [triggerQuestions, elements]);
  const triggers = useMemo(() => inspectSurveyTriggers(triggerList, triggerQuestions, globalScope, triggerAnswers, t),
    [triggerList, triggerQuestions, globalScope, triggerAnswers, t]);
  const calculationList = draft.properties.calculatedValues;
  const calculationScope = useMemo(() => getCalculationScope(triggerQuestions, triggerList), [triggerQuestions, triggerList]);
  const calculations = useMemo(() => inspectSurveyCalculations(calculationList, calculationScope), [calculationList, calculationScope]);
  const previewQuestions = useMemo(() => editableQuestion && !selectedTemplate && getConditionQuestions(editableQuestion, conditions),
    [editableQuestion, selectedTemplate, conditions]);
  const preservedExpressions = useMemo(() => inspectPreservedExpressions(draft, conditions, elements, t('Formulaire')),
    [draft, conditions, elements, t]);
  const renameEndings = editableQuestion && !selectedTemplate ? renamableEndings(preservedExpressions.endings, editableQuestion) : [];
  const selectedDependents = editableQuestion && getAffectedRules([editableQuestion], { renameEndings });
  const selectedConditions = editableQuestion ? conditions.get(editableQuestion) : undefined;
  const conditionSources = editableQuestion ? getConditionSources(editableQuestion, selectedTemplate) : [];
  const hasComplexConditions = Boolean(pendingChange?.preserved?.length);
  const formTitle = getSurveyText(draft.properties.title);
  const pageDescription = getSurveyText(displayedPage.properties.description);
  const gridLayout = draft.properties.gridLayoutEnabled === true;
  const globalReferences = getReferences();
  const selectedReferences = selectedTemplate ? getReferences(selectedTemplate) : globalReferences;

  const context = useMemo<FormesquisseExtensionContext | undefined>(() => {
    if (!extensions) return;
    const pageIndex = pages.indexOf(page);
    return structuredClone({
      document: currentDocument, readOnly,
      selection: {
        kind: selected ? 'element' : 'page', pageIndex,
        pageName: typeof page.properties.name === 'string' ? page.properties.name : undefined,
        panels: selected?.parent.panels.map(({ definition }) => definition.name) ?? [],
        index: selected?.index ?? pageIndex, properties: selectedDefinition ?? page.properties,
      },
    });
  }, [extensions, currentDocument, readOnly, pages, page, selected, selectedDefinition]);

  const latest = useRef(history);
  const sessionIds = useRef(sessionHistory?.structure);
  const [fallback, setFallback] = useState(false);
  // A remote update must not echo back through onSessionEdit.
  const received = useRef(initialDraft);
  const [saveVersion, resetSave] = useState(0);
  useLayoutEffect(() => {
    if (received.current === initialDraft) return;
    received.current = initialDraft;
    const next = createDraftHistory(initialDraft);
    const previous = latest.current.current;
    next.current.selection = previous.selection;
    const ids = sessionHistory?.structure;
    if (ids && sessionIds.current) {
      const oldKeys = draftKeys(previous.draft);
      const keys = draftKeys(initialDraft);
      const match = (key: string) => keys[ids.indexOf(sessionIds.current![oldKeys.indexOf(key)])];
      const field = match('e' + previous.selection.elementId);
      const target = getSurveyLayout(initialDraft.pages).elements.find(({ entry }) => 'e' + entry.id === field);
      const pageKey = match('p' + previous.selection.pageId);
      const keptPage = initialDraft.pages.find(item => 'p' + item.id === pageKey);
      next.current.selection = {
        pageId: (target?.parent.page ?? keptPage ?? initialDraft.pages[0]).id, elementId: target?.entry.id,
      };
      setFallback(previous.selection.elementId !== undefined ? !target : !keptPage);
      if (structure(previous.draft) !== structure(initialDraft)) {
        setFieldsVersion(value => value + 1);
        setRuleSelection(undefined);
      }
      nextPageNumber.current = Math.max(nextPageNumber.current, initialDraft.pages.length + 1);
      nextElementNumber.current = Math.max(nextElementNumber.current, describeSurveyDocument(initialDraft).elements + 1);
      sessionIds.current = ids;
    }
    latest.current = next;
    reportedDocument.current = next.current.document;
    setPendingChange(undefined);
    resetSave(version => version + 1);
    renderHistory(next);
  }, [initialDraft, sessionHistory]);
  const activeExtensions = useRef(extensions);
  useLayoutEffect(() => { activeExtensions.current = extensions; }, [extensions]);
  const pendingEvents = useRef<FormesquisseChange[]>([]);
  const selectionKey = JSON.stringify([selection.pageId, selection.elementId, page.properties.name, selectedDefinition?.name]);
  const reportedSelection = useRef(selectionKey);
  const [refusal, setRefusal] = useState<string>();

  // Run host code in the event handler, outside React's replayable state updaters.
  const setHistory = useCallback((update: (previous: typeof history) => typeof history, source: FormesquisseChangeSource = 'editor') => {
    const previous = latest.current;
    const next = update(previous);
    if (next.current.document !== previous.current.document) {
      const host = activeExtensions.current;
      if (host?.validate || host?.onChange) {
        const change = structuredClone({
          source, before: previous.current.document, after: next.current.document,
          operations: describeChange(previous.current.draft, next.current.draft, source),
        });
        const reason = host.validate?.(change);
        if (reason) {
          setJsonFeedback(undefined);
          setRefusal(reason);
          return false;
        }
        if (host.onChange) pendingEvents.current.push(change);
      }
      setRefusal(undefined);
    }
    latest.current = next;
    renderHistory(next);
    return true;
  }, []);

  useEffect(() => {
    if (currentDocument === latest.current.current.document && currentDocument !== reportedDocument.current) {
      reportedDocument.current = currentDocument;
      onChange(currentDocument, draft, latest.current.inputGroup);
      sessionIds.current = sessionHistory?.structure;
    }
    for (const change of pendingEvents.current.splice(0)) extensions?.onChange?.(change);
    const previous = reportedSelection.current;
    reportedSelection.current = selectionKey;
    if (context && previous !== selectionKey) {
      extensions?.onSelectionChange?.(context);
    }
  }, [currentDocument, draft, onChange, extensions, context, selectionKey]);

  useLayoutEffect(() => {
    if (restorePosition.current) {
      restorePosition.current = false;
      const saved = returnPosition.current;
      returnPosition.current = undefined;
      if (saved?.target.isConnected) {
        saved.target.focus({ preventScroll: true });
        window.scrollTo({ top: saved.top, behavior: 'instant' });
      }
    }
    if (pendingFocus.current === 'form') focusForm();
    if (pendingFocus.current === 'page') pageTitleInput.current?.focus();
    if (pendingFocus.current === 'element') {
      selectedCard.current?.focus();
      if (!wide) selectedCard.current?.scrollIntoView({ block: 'center' });
    }
    if (pendingFocus.current === 'palette') paletteClose.current?.focus();
    if (pendingFocus.current === 'properties') propertiesClose.current?.focus();
    if (pendingFocus.current === 'preview') previewButton.current?.focus();
    pendingFocus.current = null;
  });

  useLayoutEffect(() => {
    currentEditSession.current = editSession;
    return () => { currentEditSession.current = undefined; };
  }, [editSession]);

  useLayoutEffect(() => {
    if (!pendingChange) return;
    if (readOnly) {
      changeDialog.current?.close();
      pendingChange.cancel?.();
      setPendingChange(undefined);
    } else if (!changeDialog.current?.open) changeDialog.current?.showModal();
  }, [pendingChange, readOnly]);

  function canEdit() {
    return !changing && !readOnly && currentEditSession.current === editSession;
  }

  function automatic(panel: SidePanelName) {
    return wide && (panel === 'palette' ? paletteVisibility : propertiesVisibility) === 'auto';
  }

  function expanded(panel: SidePanelName) {
    return automatic(panel) ? !collapsed[panel] : openPanel === panel;
  }

  function setExpanded(panel: SidePanelName, value: boolean) {
    if (automatic(panel)) setCollapsed(previous => ({ ...previous, [panel]: !value }));
    else setOpenPanel(value ? panel : undefined);
  }

  function openSidePanel(panel: SidePanelName, target = header.current?.ownerDocument.activeElement) {
    if (!wide && !openPanel && target instanceof HTMLElement && header.current?.parentElement?.contains(target)) {
      returnPosition.current = { target, top: window.scrollY };
    }
    setExpanded(panel, true);
  }

  function togglePanel(panel: SidePanelName, source?: HTMLElement) {
    if (!expanded(panel)) {
      pendingFocus.current = panel;
      openSidePanel(panel, source);
      return;
    }
    if (!wide && returnPosition.current?.target.isConnected) restorePosition.current = true;
    else (panel === 'palette' ? paletteToggle : propertiesToggle).current?.focus();
    setExpanded(panel, false);
  }

  function focusForm() {
    const target = selectedCard.current ?? formPage.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: selectedCard.current ? 'center' : 'start' });
  }

  function focusPageTitle() {
    pendingFocus.current = 'page';
    if (propertiesVisibility !== 'hidden') openSidePanel('properties');
  }

  function openPreview() {
    const schema = structuredClone(toSurveySchema(draft));
    const locales = getSurveyLocales(draft, getTranslationGroups(draft, elements, t).flatMap((group) => group.fields));
    setPreview({ schema, locales });
  }

  function closePreview() {
    pendingFocus.current = activeTab === 'designer' && selected ? 'element' : 'preview';
    setPreview(undefined);
  }

  function focusTab(tab: string) {
    if (!showTab(tab)) return;
    setActiveTab(tab);
    editorTabList.current?.querySelector<HTMLButtonElement>('[aria-controls="' + headingId + '-' + tab + '"]')?.focus();
  }

  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const index = visibleTabs.findIndex(({ name }) => name === activeTab);
    const count = visibleTabs.length;
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (index + count + (direction === 'rtl' ? 1 : -1)) % count;
        break;
      case 'ArrowRight':
        nextIndex = (index + count + (direction === 'rtl' ? -1 : 1)) % count;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    focusTab(visibleTabs[nextIndex].name);
  }

  function replaceDraft(next: SurveyDraft, nextSelection: EditorSelection, source: 'json' | 'import') {
    if (!canEdit() || !setHistory((previous) => recordDraftChange(previous, next, nextSelection), source)) return false;
    nextPageNumber.current = Math.max(nextPageNumber.current, next.pages.length + 1);
    nextElementNumber.current = Math.max(nextElementNumber.current, describeSurveyDocument(next).elements + 1);
    setFieldsVersion((previous) => previous + 1);
    setRuleSelection(undefined);
    return true;
  }

  function applyJson(next: SurveyDraft) {
    const selectedName = selectedDefinition?.name;
    const selectedScope = selected?.parent.templates.map(({ definition }) => definition.name) ?? [];
    const pageName = page.properties.name;
    const matchingElement = selectedName && getSurveyLayout(next.pages).elements.find(({ entry, parent }) => (
      entry.definition.name === selectedName && parent.templates.length === selectedScope.length
      && parent.templates.every(({ definition }, index) => definition.name === selectedScope[index])
    ));
    const matchingPage = typeof pageName === 'string' && next.pages.find(({ properties }) => properties.name === pageName);
    const nextPage = (matchingElement && matchingElement.parent.page) || matchingPage || next.pages[pages.indexOf(page)] || next.pages[0];

    if (!replaceDraft(next, { pageId: nextPage.id, elementId: matchingElement ? matchingElement.entry.id : undefined }, 'json')) return false;
    setJsonFeedback({ message: t('JSON appliqué au brouillon.') });
    return true;
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || !canEdit()) return;

    const attempt = ++importAttempt.current;
    setJsonFeedback(undefined);
    try {
      const text = await file.text();
      if (attempt !== importAttempt.current || !canEdit()) return;

      const imported = parseSurveyDocument(text, t);
      const counts = describeSurveyDocument(imported);
      const pageCount = t(counts.pages === 1 ? '{0} page' : '{0} pages', counts.pages);
      const elementCount = t(counts.elements > 1 ? '{0} questions ou blocs' : '{0} question ou bloc', counts.elements);
      setPendingChange({
        title: t('Remplacer le brouillon par ce formulaire ?'),
        description: t('Le fichier « {0} » contient {1} et {2}, dont {3} en lecture seule. En confirmant, vous remplacez le brouillon en cours.', file.name, pageCount, elementCount, counts.readOnly),
        affected: [],
        label: 'Remplacer le brouillon',
        destructive: true,
        confirm: () => {
          if (!replaceDraft(imported, { pageId: imported.pages[0].id }, 'import')) return;
          setOpenPanel(undefined);
          setJsonFeedback({ message: t('Formulaire importé depuis « {0} ».', file.name) });
        },
      });
    } catch (error) {
      if (attempt === importAttempt.current && canEdit()) {
        const reason = error instanceof SurveyImportError ? error.message : t('Le fichier n’a pas pu être lu.');
        setJsonFeedback({ error: true, message: t('{0} Le brouillon en cours est intact.', reason) });
      }
    }
  }

  function exportJson() {
    downloadJson('formulaire.json', currentDocument);
    setJsonFeedback({ message: t('Le fichier formulaire.json est prêt à être téléchargé.') });
  }

  function exportCreatorJson() {
    const { definition } = splitSurveyDocument(currentDocument);
    downloadJson('formulaire-surveyjs.json', definition);
    setJsonFeedback({ message: t('Le fichier formulaire-surveyjs.json est prêt à être téléchargé.') });
  }

  function setPages(next: Page[], { selection, fromInput, properties }: DraftChange = {}) {
    if (!canEdit()) return;
    const group = fromInput ? inputGroup.current : undefined;
    return setHistory((previous) => recordDraftChange(previous, {
      ...previous.current.draft, properties: properties ?? previous.current.draft.properties, pages: next,
    }, selection, group));
  }

  function changeTheme(theme?: FormesquisseTheme) {
    if (!canEdit()) return;
    setHistory((previous) => {
      const { draft: current } = previous.current;
      const properties = { ...current.properties };
      if (theme === undefined) delete properties[surveyThemeKey];
      else properties[surveyThemeKey] = theme;
      return recordDraftChange(previous, { ...current, properties });
    });
  }

  function removeTranslationLocale(code: string, next: SurveyDraft) {
    setPendingChange({
      title: t('Retirer la langue « {0} » ?', localeLabel(code, locale)),
      description: t('Les traductions de cette langue dans les champs éditables seront retirées du formulaire.'),
      affected: [],
      label: 'Retirer la langue',
      destructive: true,
      confirm: () => setPages(next.pages, { properties: next.properties }),
    });
  }

  function changeRuleList(property: 'triggers' | 'calculatedValues', index: number | undefined, definition?: SurveyObject) {
    if (!canEdit()) return;
    if (!setHistory((previous) => {
      const { draft: current } = previous.current;
      const list = current.properties[property];
      if (list !== undefined && !Array.isArray(list)) return previous;
      const next: unknown[] = [...(list ?? [])];
      if (index === undefined) {
        if (!definition) return previous;
        next.push(definition);
      } else if (definition) {
        next[index] = definition;
      } else {
        next.splice(index, 1);
      }
      return recordDraftChange(previous, { ...current, properties: { ...current.properties, [property]: next } });
    })) return;
    if (property === 'triggers') setAnnouncement(definition ? t('Déclencheur appliqué.') : t('Déclencheur retiré.'));
    else setAnnouncement(definition ? t('Calcul appliqué.') : t('Calcul retiré.'));
  }

  const select = useCallback((selection: EditorSelection) => {
    setFallback(false);
    setHistory((previous) => ({ ...previous, current: { ...previous.current, selection } }));
  }, [setHistory]);
  const selectElement = useCallback((elementId: number) => select({ pageId: page.id, elementId }), [page.id, select]);

  // Only named, unambiguous paths can be shared across independent drafts.
  const locationKey = onLocationChange && JSON.stringify([page.properties.name,
    ...(selected ? [...selected.parent.panels, selected.entry].map(item => item.definition.name) : [])]);
  useEffect(() => {
    if (!onLocationChange || !locationKey) return;
    const names: string[] = JSON.parse(locationKey);
    const [page, ...path] = names;
    onLocationChange(names.every((name: unknown) => typeof name === 'string' && name) ? { page, path } : null);
  }, [locationKey, onLocationChange]);

  useImperativeHandle(navigationRef, () => ({
    join({ page: name, path }) {
      const matches = pages.filter(item => item.properties.name === name);
      if (!name || matches.length !== 1 || !showTab('designer') || preview || pendingChange) return false;
      const target = matches[0];
      const candidates = elements.filter(({ entry, parent }) => parent.page === target
        && parent.panels.length + 1 === path.length
        && [...parent.panels, entry].every((item, i) => path[i] && item.definition.name === path[i]));
      if (path.length && candidates.length !== 1) return false;
      setActiveTab('designer');
      select({ pageId: target.id, elementId: candidates[0]?.entry.id });
      pendingFocus.current = path.length ? 'element' : 'page';
      return true;
    },
  }));

  function available(direction: HistoryDirection) {
    return sessionHistory ? !changing && sessionHistory.canChangeHistory(direction) : history[direction].length > 0;
  }

  function changeHistory(direction: HistoryDirection) {
    if (!canEdit() || !available(direction)) return;
    if (sessionHistory) {
      const host = activeExtensions.current;
      let change: FormesquisseChange | undefined;
      let reason: string | undefined;
      setChanging(true);
      setRefusal(undefined);
      sessionHistory.changeHistory(direction, after => {
        change = structuredClone({ source: direction, before: currentDocument, after,
          operations: describeChange(draft, parseSurveyDocument(JSON.stringify(after)), direction) });
        reason = host?.validate?.(change);
        return !reason;
      }).then(applied => {
        if (!applied || !change) {
          setRefusal(reason || t('Action impossible. Vérifiez les modifications partagées et vos droits.'));
          return;
        }
        onAccepted?.(change.after);
        host?.onChange?.(change);
        setAnnouncement(t(direction === 'undo' ? 'Modification annulée.' : 'Modification rétablie.'));
      }, () => setRefusal(t('Synchronisation interrompue.'))).finally(() => setChanging(false));
      return;
    }
    if (!setHistory((previous) => restoreDraft(previous, direction), direction)) return;
    setFieldsVersion((previous) => previous + 1);
    setJsonFeedback(undefined);
    setAnnouncement(t(direction === 'undo' ? 'Modification annulée.' : 'Modification rétablie.'));
  }

  function allocatePageNumber() {
    let number = nextPageNumber.current;
    const names = new Set(pages.map(({ properties }) => typeof properties.name === 'string' && properties.name.trim().toLowerCase()));
    while (names.has(`page${number}`)) number += 1;
    nextPageNumber.current = number + 1;
    return number;
  }

  function addPage() {
    const number = allocatePageNumber();
    const next: Page = { id: number, properties: { name: `page${number}`, title: `Page ${number}` }, elements: [], elementsKey: 'elements' };
    if (setPages([...pages, next], { selection: { pageId: next.id } })) focusPageTitle();
  }

  function copyPage() {
    const number = allocatePageNumber();
    const title = copyTitle(page.properties.title, getPageTitle(page), t(' (copie)'));
    const copy = duplicatePage(page, number, `page${number}`, title, nextElementIdentity);
    const next = [...pages];
    next.splice(next.indexOf(page) + 1, 0, copy);
    if (setPages(next, { selection: { pageId: copy.id } })) {
      focusPageTitle();
      setAnnouncement(t('Page « {0} » dupliquée.', getPageTitle(page)));
    }
  }

  function movePage(delta: number) {
    const from = pages.indexOf(page);
    const to = from + delta;
    if (!pages[to]) return;
    const next = [...pages];
    next.splice(from, 1);
    next.splice(to, 0, page);
    if (setPages(next)) setAnnouncement(t('Page « {0} », position {1} sur {2}.', getPageTitle(page), to + 1, pages.length));
  }

  function updatePage(next: Page, options?: DraftChange) {
    setPages(pages.map((current) => current.id === next.id ? next : current), options);
  }

  function updateFormTitle(title: string) {
    if (!canEdit() || title === formTitle) return;
    setHistory((previous) => {
      const { draft: current } = previous.current;
      const properties = { ...current.properties };
      if (title) properties.title = title;
      else delete properties.title;
      return recordDraftChange(previous, { ...current, properties });
    });
  }

  function getAffectedRules(sources: SurveyElement[], options?: {
    renameEndings?: string[];
    removingQuestions?: boolean;
    removedPage?: Page;
    choiceValue?: string;
  }) {
    const skipManagedTriggers = options?.choiceValue === undefined;
    const involved = skipManagedTriggers ? getAffectedTriggers(triggers, sources) : [];
    const blocked = options?.removingQuestions ? [] : involved.filter((trigger) => (
      sources.some((source) => hasUneditableTriggerReference(trigger, source))
    ));
    return {
      affected: getAffectedConditions(conditions, sources, options).flatMap(({ target, property, editable }) => (
        editable && target !== options?.removedPage?.properties ? [{ target, property, editable }] : []
      )),
      preserved: [...getAffectedPreservedExpressions(preservedExpressions, sources, { ...options, skipManagedTriggers }),
        ...blocked.map(({ label }) => label)],
      triggers: involved.filter((trigger) => !blocked.includes(trigger)),
    };
  }

  function deletePage() {
    if (pages.length === 1) return;

    const remaining = pages.filter((current) => current !== page);
    const next = remaining[Math.min(pages.indexOf(page), remaining.length - 1)];
    const contents = elements.filter(({ parent }) => parent.page === page).map(({ entry }) => entry.definition);
    const rules = getAffectedRules(contents, { removingQuestions: true, removedPage: page });
    const confirm = () => {
      focusPageTitle();
      setPages(applySurveyChanges(remaining, rules.affected), { selection: { pageId: next.id } });
    };

    if (!contents.length) {
      confirm();
      return;
    }

    const count = t(contents.length === 1 ? '{0} élément' : '{0} éléments', contents.length);
    setPendingChange({
      title: t('Supprimer « {0} » ?', getPageTitle(page)),
      description: t('La suppression de cette page supprimera aussi son contenu ({0}).', count),
      ...rules,
      label: 'Supprimer la page',
      destructive: true,
      confirm,
    });
  }

  function isNameUsed(name: string, edited?: ElementLocation) {
    const normalizedName = name.trim().toLowerCase();
    if (!edited?.parent.templates.length && calculations.some(({ name }) => name.trim().toLowerCase() === normalizedName)) return true;
    return elements.some(({ entry, parent }) => (
      (!edited || entry !== edited.entry && parent.templates.at(-1) === edited.parent.templates.at(-1))
      && getElementNames(entry.definition).some((used) => used.trim().toLowerCase() === normalizedName)
    ));
  }

  function nextElementIdentity(prefix: 'question' | 'panel') {
    let id = nextElementNumber.current;
    while (isNameUsed(`${prefix}_${id}`)) {
      id += 1;
    }

    nextElementNumber.current = id + 1;
    return { id, name: `${prefix}_${id}` };
  }

  function insertElement(entry: ElementEntry, container: Container, index = container.elements.length) {
    const nextElements = [...container.elements];
    nextElements.splice(index, 0, entry);
    const destination = containers.find(item => item.container === container);
    if (!destination) return;
    return setPages(mapSurveyContainers(pages, (current) => current === container ? nextElements : current.elements), {
      selection: { pageId: destination.page.id, elementId: entry.id },
    });
  }

  function addQuestion(type: QuestionType, container = insertInto, index?: number) {
    const { id, name } = nextElementIdentity('question');
    return insertElement(createElementEntry(id, createQuestion(type, name)), container, index);
  }

  function addFieldTemplate({ label, definition }: FormesquisseFieldTemplate, container = insertInto, index?: number) {
    const { id, name } = nextElementIdentity('question');
    const { name: _name, valueName: _valueName, ...settings } = structuredClone(definition);
    const question = { ...settings, name, title: settings.title ?? label };
    return insertElement(createElementEntry(id, question), container, index);
  }

  function addPanel(type: PanelType, container = insertInto, index?: number) {
    const { id, name } = nextElementIdentity('panel');
    const definition = { type, name, title: panelTypes[type].title };
    const dynamic = type === 'paneldynamic';
    const panel: PanelEntry = {
      ...createElementEntry(id, dynamic ? { ...definition, panelCount: 1 } : definition),
      elements: [],
      elementsKey: dynamic ? 'templateElements' : 'elements',
    };
    return insertElement(panel, container, index);
  }

  function updateElement(definition: SurveyElement, fromInput = false, nextOptionNumber?: number) {
    if (!selected) return;
    const { entry, parent } = selected;
    setPages(mapSurveyContainers(pages, (container) => container === parent.container
      ? container.elements.map((current) => current === entry
        ? { ...entry, definition, nextOptionNumber: nextOptionNumber ?? entry.nextOptionNumber }
        : current)
      : container.elements), { fromInput });
  }

  function updateCustomProperty(target: 'survey' | 'designer', name: string, value: FormesquissePropertyValue | undefined) {
    if (!canEdit()) return;
    const changes = { [name]: structuredClone(value) };
    setHistory((previous) => {
      const current = previous.current.draft;
      if (target === 'survey') {
        return recordDraftChange(previous, { ...current, properties: applySettings(current.properties, changes) });
      }
      const next = selected
        ? mapSurveyContainers(current.pages, (container) => container.elements.map((entry) => (
          entry.id === selected.entry.id && entry.definition.type === selected.entry.definition.type
            ? { ...entry, definition: applySettings(entry.definition, changes) }
            : entry
        )))
        : current.pages.map((entry) => entry.id === page.id
          ? { ...entry, properties: applySettings(entry.properties, changes) }
          : entry);
      return recordDraftChange(previous, { ...current, pages: next });
    });
  }

  function renameQuestion(name: string, onFinish: (confirmed: boolean) => void) {
    if (!editableQuestion || !selectedDependents) return;
    const definition = editableQuestion;
    const renamed = { ...definition, name };
    setPendingChange({
      title: t('Renommer « {0} » ?', getQuestionTitle(definition)),
      description: t('Le nom technique deviendra « {0} ».', name),
      ...selectedDependents,
      renameEndings,
      label: 'Renommer la question',
      cancel: () => onFinish(false),
      confirm: () => {
        const rules: RuleChange[] = [];
        for (const { target, property, editable } of selectedDependents.affected) {
          const expression = createRuleExpression(editable, { from: definition, to: renamed });
          if (!expression) {
            setAnnouncement(t('Ce nom technique ne peut pas être utilisé dans les règles concernées.'));
            onFinish(false);
            return;
          }
          rules.push({ target, property, expression });
        }
        let properties: SurveyObject | undefined;
        if (selectedDependents.triggers.length) {
          const updated = renameTriggerQuestions(triggers, selectedDependents.triggers, definition, renamed);
          if (!updated) {
            setAnnouncement(t('Ce nom technique ne peut pas être utilisé dans les déclencheurs concernés.'));
            onFinish(false);
            return;
          }
          properties = { ...draft.properties, triggers: updated };
        }
        if (renameEndings.length && !definition.valueName) {
          if (!canInsertReference(name) || name.includes('.') || (name.toLowerCase() !== definition.name.toLowerCase()
            && calculationScope.references.has(name.toLowerCase()))) {
            setAnnouncement(t('Ce nom technique ne peut pas être utilisé dans les règles concernées.'));
            onFinish(false);
            return;
          }
          properties = remapEndings(properties ?? draft.properties, new Map([[definition.name.toLowerCase(), name]]));
        }
        const accepted = setPages(applySurveyChanges(pages, rules, new Map([[definition, renamed]])), { properties });
        if (accepted) onFinish(true);
      },
    });
  }

  function addChoice() {
    if (!selected || !editableQuestion || !isChoiceQuestion(editableQuestion)) return;
    let { nextOptionNumber } = selected.entry;
    const values = new Set(editableQuestion.choices?.map((choice) => String(getChoiceValue(choice))));
    while (values.has(`option_${nextOptionNumber}`)) nextOptionNumber += 1;
    const choices = [...(editableQuestion.choices ?? []), createChoice(nextOptionNumber)];
    updateElement({ ...editableQuestion, choices }, false, nextOptionNumber + 1);
  }

  function addTextItem() {
    if (!selected || editableQuestion?.type !== 'multipletext') return;
    const { nextOptionNumber } = selected.entry;
    const items = [...(editableQuestion.items ?? []), createTextItem(nextOptionNumber)];
    updateElement({ ...editableQuestion, items }, false, nextOptionNumber + 1);
  }

  function removeTextItem(item: TextItem, restoreFocus: () => void) {
    if (editableQuestion?.type !== 'multipletext') return;
    const affected = getAffectedConditions(conditions, [editableQuestion], {
      memberChanged: ({ reference }) => reference.suffix === '.' + item.name,
    });
    const confirm = () => {
      const next = { ...editableQuestion, items: editableQuestion.items?.filter((current) => current !== item) };
      setPages(applySurveyChanges(pages, affected, new Map([[editableQuestion, next]])));
      restoreFocus();
    };
    const preserved = getAffectedPreservedExpressions(preservedExpressions, [editableQuestion], { itemName: item.name });
    if (affected.length || preserved.length) {
      setPendingChange({
        title: t('Supprimer « {0} » ?', getSurveyText(item.title) || item.name),
        affected,
        preserved,
        label: 'Supprimer la zone de texte',
        destructive: true,
        confirm,
      });
      return;
    }

    confirm();
  }

  function changeChoiceValue(choice: Choice, value: ChoiceValue, finish: (confirmed: boolean) => void) {
    if (!editableQuestion || !isChoiceQuestion(editableQuestion)) return;
    const definition = editableQuestion;
    const oldValue = getChoiceValue(choice);
    const replaceValue = (answer: unknown) => answer === oldValue ? value : answer;
    const updated: ChoiceQuestion = {
      ...definition,
      choices: definition.choices?.map((item) => item === choice
        ? typeof item === 'object' ? { ...item, value } : { value, text: String(oldValue) }
        : item),
    };
    for (const key of ['defaultValue', 'correctAnswer'] as const) {
      const previous = definition[key];
      if (previous !== undefined) updated[key] = Array.isArray(previous) ? previous.map(replaceValue) : replaceValue(previous);
    }

    const { affected, preserved } = getAffectedRules([definition], { choiceValue: String(oldValue) });
    const rules: RuleChange[] = [];
    for (const { target, property, editable } of affected) {
      const expression = createRuleExpression(editable, {
        from: definition, to: updated, choice: { from: String(oldValue), to: String(value) },
      });
      if (expression) rules.push({ target, property, expression });
      else preserved.push(ruleTargets.find(({ definition }) => definition === target)?.title ?? questionConditionLabels[property]);
    }
    const confirm = () => {
      setPages(applySurveyChanges(pages, rules, new Map([[definition, updated]])));
      finish(true);
    };
    if (!affected.length && !preserved.length) {
      confirm();
      return;
    }
    setPendingChange({
      title: t('Modifier la valeur de l’option « {0} » ?', getChoiceText(choice)),
      description: t('La valeur de réponse deviendra « {0} ».', String(value)),
      label: 'Modifier la valeur',
      affected,
      preserved,
      cancel: () => finish(false),
      confirm,
    });
  }

  function removeChoice(choice: Choice, restoreFocus: () => void) {
    if (!editableQuestion || !isChoiceQuestion(editableQuestion)) return;
    const definition = editableQuestion;
    const value = getChoiceValue(choice);

    const rules = getAffectedRules([definition], { choiceValue: String(value) });
    const confirm = () => {
      const updated: ChoiceQuestion = {
        ...definition,
        choices: definition.choices?.filter((current) => current !== choice),
      };
      if (!updated.choices?.some((current) => getChoiceValue(current) === value)) {
        const { correctAnswer } = definition;
        if (Array.isArray(correctAnswer) && correctAnswer.includes(value)) {
          const remaining = correctAnswer.filter((answer) => answer !== value);
          if (remaining.length) updated.correctAnswer = remaining;
          else delete updated.correctAnswer;
        } else if (correctAnswer === value) {
          delete updated.correctAnswer;
        }
      }
      setPages(applySurveyChanges(pages, rules.affected, new Map([[definition, updated]])));
      restoreFocus();
    };

    if (!rules.affected.length && !rules.preserved.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: t('Supprimer l’option « {0} » ?', getChoiceText(choice)),
      ...rules,
      label: 'Supprimer l’option',
      destructive: true,
      confirm,
    });
  }

  function removeMatrixMember(next: MatrixQuestion, label: string, restoreFocus: () => void, columnName?: string) {
    if (!editableQuestion) return;

    const affected = getAffectedConditions(conditions, [editableQuestion], {
      memberChanged: (condition) => {
        const member = getMemberComparisons(next, condition.source.name)
          .find(({ suffix }) => suffix === condition.reference.suffix);
        return !member || !createConditionExpression({ ...condition, source: member.question });
      },
    });
    const preserved = getAffectedPreservedExpressions(preservedExpressions, [editableQuestion], { columnName });
    const confirm = () => {
      setPages(applySurveyChanges(pages, affected, new Map([[editableQuestion, next]])));
      restoreFocus();
    };
    if (affected.length || preserved.length) {
      setPendingChange({
        title: t('Supprimer « {0} » ?', label),
        label: 'Supprimer',
        affected,
        preserved,
        destructive: true,
        confirm,
      });
      return;
    }

    confirm();
  }

  function duplicateQuestion() {
    if (!selected || !editableQuestion) return;
    const { id, name } = nextElementIdentity('question');
    const definition = structuredClone(editableQuestion);
    definition.name = name;
    definition.title = copyTitle(editableQuestion.title, getQuestionTitle(editableQuestion), t(' (copie)'));
    if (definition.valueName) definition.valueName = name;
    pendingFocus.current = 'element';
    insertElement({ ...selected.entry, id, definition }, selected.parent.container, selected.index + 1);
  }

  function deleteElement() {
    if (!selected) return;
    const { entry: { definition }, index, parent: { container } } = selected;
    const descendants = selectedPanel ? elements.filter(({ parent }) => parent.panels.includes(selectedPanel)) : [];
    const rules = getAffectedRules([definition, ...descendants.map(({ entry }) => entry.definition)], { removingQuestions: true });
    const confirm = () => {
      const next = container.elements[index + 1] ?? container.elements[index - 1] ?? (isPanel(container) ? container : undefined);
      if (next) pendingFocus.current = 'element';
      else focusPageTitle();
      setPages(applySurveyChanges(pages, rules.affected, new Map([[definition, undefined]])), {
        selection: { pageId: page.id, elementId: next?.id },
      });
    };

    if (!descendants.length && !rules.affected.length && !rules.preserved.length && !rules.triggers.length) {
      confirm();
      return;
    }

    setPendingChange({
      title: t('Supprimer « {0} » ?', getQuestionTitle(definition)),
      description: descendants.length > 0
        ? t('La suppression du panneau retirera aussi son contenu ({0}).', t(descendants.length === 1 ? '{0} élément' : '{0} éléments', descendants.length))
        : undefined,
      ...rules,
      label: selectedPanel ? 'Supprimer le panneau' : 'Supprimer la question',
      destructive: true,
      confirm,
    });
  }

  function finishChange(confirmed: boolean) {
    changeDialog.current?.close();
    setPendingChange(undefined);
    if (confirmed && canEdit()) pendingChange?.confirm();
    else pendingChange?.cancel?.();
  }

  function moveElement(source: ElementLocation, destination: ContainerLocation, position: number) {
    if (!canEdit()) return false;
    const moved = moveSurveyElement(pages, source, destination, position);
    if (!moved) return false;

    if (!setPages(moved.pages, { selection: { pageId: destination.page.id, elementId: source.entry.id } })) return false;
    if (source.parent !== destination) pendingFocus.current = 'element';
    setAnnouncement(t(isPanel(source.entry)
      ? 'Panneau « {0} » déplacé vers « {1} », position {2} sur {3}.'
      : 'Question « {0} » déplacée vers « {1} », position {2} sur {3}.',
    getQuestionTitle(source.entry.definition), getContainerPath(destination), position + 1, moved.count));
    return true;
  }

  function insertAt(item: PaletteEntry, destination: ContainerLocation, position: number) {
    if (!canEdit() || !item.onAdd(destination.container, position)) return;
    if (!wide) setOpenPanel(undefined);
    pendingFocus.current = 'element';
    setAnnouncement(t('Ajout dans « {0} », position {1}.', getContainerPath(destination), position + 1));
  }

  function resolveDrop(over: DragEndEvent['over']) {
    if (!over) return;
    return getPaletteInsertion(elements, containers, over.data.current?.insertion ?? over.data.current?.containerId ?? over.id);
  }

  function missingDestination() {
    setRefusal(t('Insertion annulée. La destination ou le type n’est plus disponible.'));
  }

  function resetDrag() {
    setHoverPage(undefined);
    dragSource.current?.focus({ preventScroll: true });
    dragSource.current = null;
    dragTarget.current = null;
  }

  useEffect(() => {
    function interrupt() {
      if (dragSource.current) document.dispatchEvent(new PointerEvent('pointercancel'));
    }
    window.addEventListener('blur', interrupt);
    return () => window.removeEventListener('blur', interrupt);
  }, []);

  // Cancel the pointer sensor before a remote deletion can expose another
  // drop zone under the stationary pointer.
  useLayoutEffect(() => {
    if (dragSource.current && (readOnly || (dragTarget.current && !resolveDrop(dragTarget.current)))) {
      document.dispatchEvent(new PointerEvent('pointercancel'));
      missingDestination();
    }
  }, [pages, readOnly]);

  function finishDrag({ active, over }: DragEndEvent) {
    resetDrag();
    const targetId = over?.data.current?.containerId ?? over?.id;
    if (active.data.current?.paletteLabel !== undefined) {
      const item = paletteEntries.find(item => item.id === active.id);
      const insertion = resolveDrop(over);
      if (!over) setAnnouncement(t('Déplacement annulé.'));
      else if (!item || !insertion) missingDestination();
      else insertAt(item, insertion.destination, insertion.position);
      return;
    }

    const source = elements.find(({ entry }) => entry.id === active.id);
    const target = elements.find(({ entry }) => entry.id === over?.id);
    const destination = target?.parent ?? containers.find(({ container }) => getContainerId(container) === targetId);
    if (!source || !destination) {
      setAnnouncement(t('Déplacement annulé.'));
      return;
    }

    const destinationSize = destination.container.elements.length;
    const position = target?.index ?? (source.parent === destination ? destinationSize - 1 : destinationSize);
    if (!moveElement(source, destination, position)) {
      setAnnouncement(t('Déplacement annulé.'));
    }
  }

  function getChoiceSources(target: ElementLocation) {
    const template = target.parent.templates.at(-1);
    const inScope = new Map<string, ElementLocation>();
    for (const location of elements) {
      const scope = location.parent.templates.at(-1);
      const name = location.entry.definition.name;
      if (name && (!scope || scope === template) && (!inScope.has(name) || scope === template)) {
        inScope.set(name, location);
      }
    }
    return [...inScope].flatMap(([name, location]) => {
      const { definition } = location.entry;
      if (!isEditableQuestion(definition) || !isChoiceQuestion(definition)) return [];
      if (location.parent.templates.at(-1) !== template && typeof definition.choicesFromQuestion === 'string') return [];
      const seen = new Set([target]);
      let source: ElementLocation | undefined = location;
      while (source) {
        if (seen.has(source)) return [];
        seen.add(source);
        const next: unknown = source.entry.definition.choicesFromQuestion;
        source = typeof next === 'string' ? inScope.get(next) : undefined;
      }
      return [{ name, title: getQuestionTitle(definition) }];
    });
  }

  function getFilterTargets() {
    const inScope = new Map<string, SurveyElement>();
    for (const { entry: { definition }, parent } of elements) {
      const scope = parent.templates.at(-1);
      const name = definition.name;
      if (name && (!scope || scope === selectedTemplate) && (!inScope.has(name) || scope === selectedTemplate)) {
        inScope.set(name, definition);
      }
    }
    return [...inScope].flatMap(([name, definition]) => (
      ['matrixdropdown', 'matrixdynamic', 'paneldynamic'].includes(definition.type)
        ? [{ name, title: getQuestionTitle(definition) }] : []
    ));
  }

  function getConditionSources(target?: SurveyObject, template?: PanelEntry, includeGlobal = false): ConditionSource[] {
    return elements.flatMap(({ entry: { definition }, parent }) => {
      const sourceTemplate = parent.templates.at(-1);
      if (sourceTemplate !== template && !(includeGlobal && !sourceTemplate)) return [];
      if (!isEditableQuestion(definition) || definition === target || !getConditionOperators(definition).length) return [];
      let unavailable: string | undefined;
      if (target && getConditionQuestions(definition, conditions).some((question) => question === target)) {
        unavailable = 'créerait un cycle';
      } else if (!canReferenceName(definition.name)) {
        unavailable = 'nom technique incompatible';
      } else if (definition.valueName && definition.valueName !== definition.name) {
        unavailable = 'nom de réponse distinct';
      } else if (isChoiceQuestion(definition)) {
        if (definition.choicesFromQuestion || definition.choicesByUrl) unavailable = 'options dynamiques';
        else if (!definition.choices?.length) unavailable = 'aucune option';
      }
      const localToPanel = Boolean(sourceTemplate);
      const value = (includeGlobal && localToPanel ? 'panel.' : '') + definition.name;
      const pageTitle = includeGlobal && localToPanel ? 'Occurrence en cours' : getContainerPath(parent);
      return [{ question: definition, pageTitle, value, localToPanel, unavailable }];
    });
  }

  function getRuleSources({ definition, template }: { definition?: SurveyObject; template?: PanelEntry }): ConditionSource[] {
    const sources = getConditionSources(definition, template, true);
    const scope = scopesByTemplate.get(template);
    if (!scope) return sources;
    for (const reference of scope.comparisons.values()) {
      if (definition && reference.owner === definition) continue;
      const dependencies = [...(reference.dependencies ?? [])];
      if (reference.owner) dependencies.push(reference.owner);
      const createsCycle = dependencies.some((dependency) => getConditionQuestions(dependency, conditions).some((source) => source === definition));
      sources.push({
        question: reference.question, reference, value: getComparisonName(reference),
        title: reference.title, pageTitle: reference.context, unavailable: createsCycle ? 'créerait un cycle' : undefined,
      });
    }
    return sources;
  }

  function getReferences(template?: PanelEntry): SurveyReferenceOptions {
    const answers = new Map<string, { name: string; title: string }>();
    function addAnswer(name: string, title: string) {
      if (!answers.has(name.toLowerCase())) answers.set(name.toLowerCase(), { name, title });
    }
    for (const { name, title, path } of triggerAnswers) addAnswer(name, [title, path].filter(Boolean).join(' · '));
    for (const name of getTriggerVariableNames(triggerList)) addAnswer(name, 'Variable du formulaire');
    if (template) {
      addAnswer('panelIndex', 'Index de l’occurrence (à partir de 0)');
      for (const { valueName, title, definition } of getTriggerQuestions(ruleTargets, template)) {
        if (!isDisplayElement(definition) && canReferenceName(valueName)) addAnswer('panel.' + valueName, title);
      }
      for (const reference of scopesByTemplate.get(template)?.comparisons.values() ?? []) {
        if (reference.prefix) addAnswer(getComparisonName(reference), `${reference.title} · ${reference.context}`);
      }
    }
    return {
      answers: [...answers.values()],
      calculations: calculations.filter(({ nameError }) => !nameError).map(({ name }) => name),
    };
  }

  function openRule(elementId: number, property: QuestionConditionProperty) {
    setRuleView('conditions');
    setRuleSelection({ targetId: 'element-' + elementId, property });
    focusTab('rules');
  }

  const paletteEntries: PaletteEntry[] = [
    ...questionPalette.map<PaletteEntry>((type) => ({
      id: `type:${type}`, icon: questionTypes[type].icon, label: t(questionTypes[type].label),
      description: t(questionTypes[type].description), onAdd: (container, index) => addQuestion(type, container, index),
    })),
    ...panelPalette.map<PaletteEntry>((type) => ({
      id: `type:${type}`, icon: panelTypes[type].icon, label: t(panelTypes[type].label),
      description: t(panelTypes[type].description), onAdd: (container, index) => addPanel(type, container, index),
    })),
    ...templates.map<PaletteEntry>((template) => ({
      id: `template:${template.id}`, icon: '◇', label: template.label,
      description: template.description, onAdd: (container, index) => addFieldTemplate(template, container, index),
    })),
  ];

  const editPageTitle = titleEditor(page.properties.title);
  const editLabel = editableQuestion && titleEditor(editableQuestion.title);
  const cardEditing = !readOnly && propertiesVisibility !== 'hidden' && displayedPage === page;
  const elementActions = selected && (
    <ElementActions
      key={`${getContainerId(selected.parent.container)}-${selected.entry.id}-${fieldsVersion}`}
      location={selected}
      destinations={containers.filter((current) => current !== selected.parent && canMoveInto(selected, current))}
      onReorder={(position) => moveElement(selected, selected.parent, position)}
      onMove={(destination) => moveElement(selected, destination, destination.container.elements.length)}
      onDuplicate={editableQuestion && showType(getPaletteType(editableQuestion)) ? duplicateQuestion : undefined}
      onDelete={deleteElement}
    />
  );
  const cardActions = cardEditing && editableQuestion && (
    <div className="fq-card-tools">
      {showProperty('title') && editLabel && editableQuestion.type !== 'html' && editableQuestion.type !== 'image' && (
        <CardTitleEdit label={t('Modifier le libellé')} value={getSurveyText(editableQuestion.title)}
          onCommit={title => updateElement({ ...editableQuestion, title: editLabel(title) })} />
      )}
      {showProperty('isRequired') && !isDisplayElement(editableQuestion) && editableQuestion.type !== 'expression'
        && !hasRequiredCondition(editableQuestion) && (
          <button className="fq-editor-button" type="button" aria-pressed={Boolean(editableQuestion.isRequired)}
            onClick={() => updateElement({ ...editableQuestion, isRequired: !editableQuestion.isRequired })}>
            {t('Obligatoire')}
          </button>
        )}
      <details>
        <summary>{t('Actions de la carte')}</summary>
        {elementActions}
      </details>
    </div>
  );

  const path = selected
    ? [getContainerPath(selected.parent), getQuestionTitle(selected.entry.definition)].join(' › ')
    : getPageTitle(page);
  const panelButtons = (
    <>
      {paletteVisibility !== 'hidden' && <button
        className="fq-editor-button fq-panel-toggle"
        data-visibility={paletteVisibility}
        type="button"
        ref={paletteToggle}
        aria-controls={paletteId}
        aria-expanded={expanded('palette')}
        onClick={event => togglePanel('palette', event.currentTarget)}
      >
        {t('Palette')}
      </button>}
      {propertiesVisibility !== 'hidden' && <button
        className="fq-editor-button fq-panel-toggle"
        data-visibility={propertiesVisibility}
        type="button"
        ref={propertiesToggle}
        aria-controls={propertiesId}
        aria-expanded={expanded('properties')}
        onClick={event => togglePanel('properties', event.currentTarget)}
      >
        {t('Propriétés')}
      </button>}
      {propertiesVisibility !== 'hidden' && !readOnly && (
        <PropertyErrors panelId={propertiesId} reveal={() => openSidePanel('properties', propertiesToggle.current)} />
      )}
    </>
  );

  const openJsonTab = showTab('json') && !readOnly ? () => focusTab('json') : undefined;

  return (
    <section className="fq-editor" lang={locale} dir={direction} style={editorStyle} data-read-only={readOnly || undefined} aria-labelledby={headingId}
      onFocusCapture={() => { inputGroup.current += 1; }}>
      <header ref={header} className="fq-editor-header">
        <div className="fq-editor-heading">
          <h1 id={headingId}>{formTitle.trim() || t('Éditeur de formulaires')}</h1>
          {readOnly && <div className="fq-save-status">{t('Lecture seule')}</div>}
          {persistence ? <EditorSave key={saveVersion} document={currentDocument} persistence={persistence} readOnly={readOnly} />
            : saveStatus && <SaveStatus status={saveStatus} readOnly={readOnly} />}
        </div>
        <button
          className="fq-editor-button fq-editor-primary"
          type="button"
          ref={previewButton}
          aria-haspopup="dialog"
          onClick={openPreview}
        >
          {t('Aperçu')}
        </button>
        <div className="fq-editor-actions fq-workspace-tools">
          {activeTab === 'designer' && (
            <>
              {showProperty('title') && isEditableText(draft.properties.title) && (
                readOnly ? <button className="fq-editor-button" type="button" disabled>{t('Modifier le titre')}</button>
                  : <FormTitleEditor title={formTitle} references={globalReferences} onSave={updateFormTitle} />
              )}
              {wide && panelButtons}
            </>
          )}
          <div className="fq-editor-actions" role="group" aria-label={t('Historique')}>
            <button className="fq-editor-button" type="button" disabled={readOnly} aria-disabled={!available('undo') || readOnly} onClick={() => changeHistory('undo')}>
              {t('Annuler')}
            </button>
            <button className="fq-editor-button" type="button" disabled={readOnly} aria-disabled={!available('redo') || readOnly} onClick={() => changeHistory('redo')}>
              {t('Rétablir')}
            </button>
          </div>
          {context && extensions?.actions?.map((action) => (
            <button key={action.id} type="button" className="fq-editor-button"
              disabled={action.disabled?.(context)} onClick={() => action.run(context)}>{action.label}</button>
          ))}
          <div className="fq-editor-actions fq-file-actions" role="group" aria-label="JSON">
            <input ref={fileInput} type="file" accept=".json,application/json" hidden disabled={readOnly} onChange={importJson} />
            <button className="fq-editor-button" type="button" disabled={readOnly} onClick={() => fileInput.current?.click()}>
              {t('Importer le JSON')}
            </button>
            <button className="fq-editor-button" type="button" onClick={exportJson}>{t('Exporter le JSON')}</button>
          </div>
        </div>
      </header>
      {fallback && <p className="fq-json-feedback" role="status">
        {t('Sélection supprimée. La page disponible est sélectionnée.')}
        <button type="button" onClick={() => { setFallback(false); pageTitleInput.current?.focus(); }}>{t('Rejoindre la page')}</button>
      </p>}
      {refusal && <p className="fq-json-feedback" data-error="true" role="alert">{refusal}</p>}
      {jsonFeedback && (
        <p className="fq-json-feedback" data-error={jsonFeedback.error || undefined} role={jsonFeedback.error ? 'alert' : 'status'}>
          {jsonFeedback.message}
        </p>
      )}
      <SurveyCompatibility document={currentDocument} endings={preservedExpressions.endings} />
      {visibleTabs.length > 0 && (
        <div ref={editorTabList} className="fq-editor-tabs" role="tablist" aria-label={t('Vues de l’éditeur')} onKeyDown={navigateTabs}>
          {visibleTabs.map(({ name, label }) => (
            <button
              className="fq-editor-tab"
              key={name}
              id={`${headingId}-${name}-tab`}
              type="button"
              role="tab"
              aria-selected={activeTab === name}
              aria-controls={`${headingId}-${name}`}
              tabIndex={activeTab === name ? 0 : -1}
              onClick={() => setActiveTab(name)}
            >
              {name.startsWith('host-') ? label : t(label)}
            </button>
          ))}
        </div>
      )}
      <EditorTabPanel
        className="fq-editor-layout"
        headingId={headingId} name="designer" active={activeTab} visible={showTab('designer')}
      >
        {!wide && (
          <nav className="fq-compact-navigation" aria-label={t('Concepteur')}>
            <div>
              <button type="button" className="fq-editor-button" onClick={() => {
                if (!openPanel) return focusForm();
                returnPosition.current = undefined;
                pendingFocus.current = 'form';
                setOpenPanel(undefined);
              }}>{t('Formulaire')}</button>
              {panelButtons}
            </div>
            <div className="fq-selection-path" title={path}>{path}</div>
          </nav>
        )}
        <DndContext
          sensors={[pointerSensor]}
          collisionDetection={detectEditorDrop}
          autoScroll={{ threshold: { x: 0.08, y: 0.12 } }}
          onDragStart={({ active, activatorEvent }) => {
            if (active.data.current?.paletteLabel !== undefined && activatorEvent.target instanceof Element) {
              dragSource.current = activatorEvent.target.closest('button');
              setAnnouncement('');
            }
          }}
          onDragOver={({ over }) => {
            if (!dragSource.current) return;
            dragTarget.current = over;
            const insertion = resolveDrop(over);
            if (!insertion) return;
            const { destination, position } = insertion;
            if (over?.id === getContainerId(destination.page)) setHoverPage(destination.page.id);
            setAnnouncement(t('Destination « {0} », position {1}.', getContainerPath(destination), position + 1));
          }}
          onDragCancel={resetDrag}
          onDragEnd={finishDrag}
          accessibility={{
            announcements: {
              onDragStart: () => t('Déplacement en cours.'),
              onDragOver: () => undefined,
              onDragEnd: () => undefined,
              onDragCancel: () => t('Déplacement annulé.'),
            },
          }}
        >
          {paletteVisibility !== 'hidden' && <SidePanel
            id={paletteId}
            placement="palette"
            visibility={paletteVisibility}
            title={t('Types de questions')}
            closeLabel={t('Fermer la palette')}
            expanded={expanded('palette')}
            closeRef={paletteClose}
            onClose={() => togglePanel('palette')}
            readOnly={readOnly}
          >
            {hasPalette && !readOnly && isPanel(insertInto) && (
              <p className="fq-editor-hint fq-insertion-context">
                {t(isDynamicPanel(insertInto) ? 'Ajouter au modèle de « {0} »' : 'Ajouter dans « {0} »',
                  getQuestionTitle(insertInto.definition))}
              </p>
            )}
            {!hasPalette && <p className="fq-editor-hint">{t('Aucun type disponible.')}</p>}
            <QuestionPalette readOnly={readOnly} configuration={palette} entries={paletteEntries}
              containers={containers} initial={insertInto} onInsert={insertAt} onMissing={missingDestination} />
          </SidePanel>}

          <section ref={formPage} tabIndex={-1} className="fq-editor-panel fq-editor-page" aria-labelledby={`${headingId}-page`}>
            <nav className="fq-page-navigation" aria-label={t('Pages du formulaire')}>
              {designer?.pageNavigation === 'select' ? (
                <div className="fq-editor-fields">
                  <label>
                    {t('Page à modifier')}
                    <select value={page.id} onChange={(event) => select({ pageId: Number(event.currentTarget.value) })}>
                      {pages.map((current) => <option key={current.id} value={current.id}>{getPageTitle(current)}</option>)}
                    </select>
                  </label>
                </div>
              ) : pages.map((current) => (
                <PageButton
                  key={current.id}
                  page={current}
                  active={current === displayedPage}
                  onSelect={() => select({ pageId: current.id })}
                />
              ))}
              <button className="fq-editor-button" type="button" disabled={readOnly} onClick={addPage}>
                <span aria-hidden="true">+ </span>{t('Ajouter une page')}
              </button>
            </nav>

            <div className="fq-page-heading">
              <h2 id={`${headingId}-page`}>{getPageTitle(displayedPage)}</h2>
              {cardEditing && showProperty('title') && editPageTitle && (
                <CardTitleEdit key={page.id} label={t('Renommer la page')} value={getSurveyText(page.properties.title)}
                  onCommit={title => updatePage({ ...page, properties: { ...page.properties, title: editPageTitle(title) } })} />
              )}
              {selected && propertiesVisibility !== 'hidden' && (
                <button className="fq-editor-button" type="button" onClick={() => {
                  focusPageTitle();
                  select({ pageId: page.id });
                }}>
                  {readOnly ? t('Propriétés de la page') : t('Modifier la page')}
                </button>
              )}
            </div>
            {pageDescription && <p className="fq-page-description">{pageDescription}</p>}
            {displayedPage.elements.length === 0 ? (
              <EmptyPage page={displayedPage} onAdd={hasPalette && !readOnly ? () => {
                if (!expanded('palette')) togglePanel('palette');
                else document.getElementById(paletteId)?.querySelector('input')?.focus();
              } : undefined} />
            ) : (
              <ElementList container={displayedPage} selection={{
                selectedId: selection.elementId,
                selectedRef: selectedCard,
                actions: cardActions,
                previewQuestions: previewQuestions || undefined,
                previewCalculations: calculationList,
                previewLocale: getOpeningLocale(draft.properties),
                previewTheme: draft.properties[surveyThemeKey],
                readOnly,
                onSelect: selectElement,
              }} />
            )}
          </section>
          <PalettePreview />
        </DndContext>

        {propertiesVisibility !== 'hidden' && <SidePanel
          id={propertiesId}
          placement="properties"
          selectionKey={selected ? `element-${selected.entry.id}` : `page-${page.id}`}
          visibility={propertiesVisibility}
          title={t('Propriétés')}
          path={wide && selected ? path : undefined}
          closeLabel={t('Fermer les propriétés')}
          expanded={expanded('properties')}
          closeRef={propertiesClose}
          onClose={() => togglePanel('properties')}
          readOnly={readOnly}
        >
          {selected && selectedDefinition ? (
            <>
              {selectedPanel ? (
                <PanelProperties
                  key={`${selectedPanel.id}-${fieldsVersion}`} panel={selectedPanel}
                  references={selectedReferences} occurrenceReferences={getReferences(selectedPanel)}
                  showProperty={showProperty} onChange={updateElement} customPropertyNames={customPropertyNames}
                />
              ) : editableQuestion && selectedDependents ? (
                <QuestionProperties
                  key={`${selected.entry.id}-${fieldsVersion}`}
                  question={editableQuestion}
                  references={selectedReferences}
                  showProperty={showProperty}
                  customPropertyNames={customPropertyNames}
                  isNameUsed={(name) => isNameUsed(name, selected)}
                  requiresRenameConfirmation={Boolean(
                    renameEndings.length || selectedDependents.affected.length
                    || selectedDependents.preserved.length || selectedDependents.triggers.length,
                  )}
                  onChange={updateElement}
                  onRename={renameQuestion}
                  choiceSettings={isChoiceQuestion(editableQuestion) && (
                    <ChoiceSettings question={editableQuestion} sources={getChoiceSources(selected)} references={selectedReferences}
                      onChange={updateElement} onAddChoice={addChoice} onRemoveChoice={removeChoice} onChangeValue={changeChoiceValue} />
                  )}
                  onAddTextItem={addTextItem}
                  onRemoveTextItem={removeTextItem}
                >
                  <NativeQuestionSettings question={editableQuestion} references={selectedReferences}
                    filterTargets={editableQuestion.type === 'filter' ? getFilterTargets() : []}
                    onChange={(changes, fromInput) => updateElement(applySettings(editableQuestion, changes), fromInput)}
                  />
                  {isMatrixQuestion(editableQuestion) && (
                    <MatrixSettings
                      question={editableQuestion}
                      references={selectedReferences}
                      sources={getChoiceSources(selected)}
                      showValidators={showProperty('validators')}
                      nextOptionNumber={selected.entry.nextOptionNumber}
                      onChange={updateElement}
                      onAdd={(next) => updateElement(next, false, selected.entry.nextOptionNumber + 1)}
                      onRemove={removeMatrixMember}
                    />
                  )}
                </QuestionProperties>
              ) : designerGroups.length ? (
                <PreservedProperties names={Object.keys(selectedDefinition).filter((key) =>
                  key !== 'type' && key !== 'name' && !customPropertyNames.has(key))} />
              ) : (
                <p className="fq-editor-hint">{t('Cet élément est en lecture seule. Sa configuration est conservée à l’export.')}</p>
              )}
              {showProperty('startWithNewLine') && (selectedPanel || editableQuestion) && selected.index > 0 && (
                selectedDefinition.startWithNewLine === undefined || typeof selectedDefinition.startWithNewLine === 'boolean'
              ) && (
                <ElementLayout element={selectedDefinition} onChange={(startWithNewLine) => updateElement({
                  ...selectedDefinition, startWithNewLine,
                })} />
              )}
              {showProperty('layout') && (selectedPanel || editableQuestion) && (
                <ElementLayoutSettings key={`layout-${selected.entry.id}-${fieldsVersion}`} definition={selectedDefinition}
                  panel={selectedPanel || undefined} grid={gridLayout} onChange={(changes) => updateElement(
                    applySettings(selectedDefinition, changes),
                  )} />
              )}
              {editableQuestion && (
                <>
                  {!isDisplayElement(editableQuestion) && (showProperty('validators') || advancedConditions.length > 0) && (
                    <details className="fq-advanced-validations" key={selected.entry.id}>
                      <summary>{t('Validations avancées')}</summary>
                      <div className="fq-editor-fields" key={fieldsVersion}>
                        {showProperty('validators') && <ValidationSettings question={editableQuestion} references={selectedReferences} onChange={updateElement} />}
                        {advancedConditions.map((property) => (
                          <ConditionSettings
                            key={property}
                            question={editableQuestion}
                            property={property}
                            condition={selectedConditions?.[property]?.editable}
                            sources={conditionSources}
                            onChange={(expression) => updateElement({ ...editableQuestion, [property]: expression })}
                            onOpenRules={showTab('rules') ? () => openRule(selected.entry.id, property) : undefined}
                          />
                        ))}
                      </div>
                    </details>
                  )}
                  {showProperty('visibleIf') && (
                    <ConditionSettings
                      key={`condition-${selected.entry.id}-${fieldsVersion}`}
                      question={editableQuestion}
                      property="visibleIf"
                      condition={selectedConditions?.visibleIf?.editable}
                      sources={conditionSources}
                      onChange={(visibleIf) => updateElement({ ...editableQuestion, visibleIf })}
                      onOpenRules={showTab('rules') ? () => openRule(selected.entry.id, 'visibleIf') : undefined}
                    />
                  )}
                </>
              )}
              <CustomProperties key={`element-${selected.entry.id}-${fieldsVersion}`} definition={selectedDefinition}
                groups={designerGroups} readOnly={readOnly} onChange={(name, value) => updateCustomProperty('designer', name, value)} />
              {elementActions}
            </>
          ) : (
            <div className="fq-editor-fields">
              {showProperty('title') && <SurveyReferenceField propertyKey="title"
                label={t('Titre de la page')} inputRef={pageTitleInput} references={globalReferences}
                value={getSurveyText(page.properties.title)} readOnly={!editPageTitle}
                onChange={(title, fromInput) => editPageTitle && updatePage(
                  { ...page, properties: { ...page.properties, title: editPageTitle(title) } }, { fromInput },
                )}
              />}
              {showProperty('description') && <SurveyReferenceField propertyKey="description"
                label={t('Description de la page')} rows={2} references={globalReferences}
                value={getSurveyText(displayedPage.properties.description)} readOnly={!isEditableText(page.properties.description)}
                onChange={(description, fromInput) => updatePage(
                  { ...page, properties: { ...page.properties, description } }, { fromInput },
                )}
              />}
              {showProperty('pageSettings') && <PageNavigationSettings key={`${page.id}-${fieldsVersion}`} properties={page.properties}
                locale={getOpeningLocale(draft.properties)} onChange={(changes, fromInput) => updatePage(
                  { ...page, properties: applySettings(page.properties, changes) }, { fromInput },
                )} />}
              {showProperty('layout') && <PageLayoutSettings key={`layout-${page.id}-${fieldsVersion}`} properties={page.properties}
                container={page} grid={gridLayout} onChange={(changes) => updatePage({ ...page, properties: applySettings(page.properties, changes) })} />}
              <CustomProperties key={`page-${page.id}-${fieldsVersion}`} definition={page.properties}
                groups={designerGroups} readOnly={readOnly} onChange={(name, value) => updateCustomProperty('designer', name, value)} />
              <PreservedProperties names={Object.keys(page.properties).filter((key) => key !== 'name' && !customPropertyNames.has(key)
                && (key === 'title' ? !editPageTitle : key !== 'description' || !isEditableText(page.properties[key]))
                && (!showProperty('pageSettings') || !pageNavigationProperties.includes(key))
                && (!showProperty('layout') || !containerLayoutProperties.includes(key)))} />
              <div className="fq-editor-actions">
                <button className="fq-editor-button" type="button" onClick={copyPage}
                  disabled={elements.some(({ parent, entry }) => parent.page === page && !showType(getPaletteType(entry.definition)))}>
                  {t('Dupliquer la page')}
                </button>
                <button className="fq-editor-button" type="button" aria-disabled={page === pages[0]} onClick={() => movePage(-1)}>
                  {t('Avancer la page')}
                </button>
                <button className="fq-editor-button" type="button" aria-disabled={page === pages.at(-1)} onClick={() => movePage(1)}>
                  {t('Reculer la page')}
                </button>
              </div>
              <button
                className="fq-editor-button fq-editor-danger"
                type="button"
                disabled={pages.length === 1}
                onClick={deletePage}
              >
                {t('Supprimer la page')}
              </button>
            </div>
          )}
        </SidePanel>}
      </EditorTabPanel>
      <EditorTabPanel headingId={headingId} name="settings" active={activeTab} visible={showTab('settings')}>
        <SurveySettings destinations={destinations} key={fieldsVersion} draft={draft} references={globalReferences} readOnly={readOnly}
          onChange={(changes, fromInput) => setPages(pages, { properties: applySettings(draft.properties, changes), fromInput })}>
          <CustomProperties definition={draft.properties} groups={getPropertyGroups(propertyGroups, 'survey')}
            readOnly={readOnly} onChange={(name, value) => updateCustomProperty('survey', name, value)} />
        </SurveySettings>
      </EditorTabPanel>
      <EditorTabPanel headingId={headingId} name="rules" active={activeTab} visible={showTab('rules')}>
        <div className="fq-editor-actions fq-rule-views" role="group" aria-label={t('Types de règles')}>
          <button className="fq-editor-button" type="button" aria-pressed={ruleView === 'conditions'} onClick={() => setRuleView('conditions')}>{t('Conditions')}</button>
          <button className="fq-editor-button" type="button" aria-pressed={ruleView === 'triggers'} onClick={() => setRuleView('triggers')}>{t('Déclencheurs')}</button>
          <button className="fq-editor-button" type="button" aria-pressed={ruleView === 'calculations'} onClick={() => setRuleView('calculations')}>{t('Calculs')}</button>
        </div>
        <fieldset className="fq-editor-controls" disabled={readOnly} hidden={ruleView !== 'conditions'}>
          <SurveyRulesEditor
            targets={ruleTargets}
            conditions={conditions}
            selection={ruleSelection}
            version={fieldsVersion}
            getSources={getRuleSources}
            onSelect={setRuleSelection}
            onChange={({ definition }, property, expression) => {
              if (!setPages(applySurveyChanges(pages, [{ target: definition, property, expression }]))) return;
              setFieldsVersion((previous) => previous + 1);
              setAnnouncement(t(expression === undefined ? 'Règle retirée.' : 'Règle appliquée.'));
            }}
            onOpenJson={openJsonTab}
          />
        </fieldset>
        <fieldset className="fq-editor-controls" disabled={readOnly} hidden={ruleView !== 'triggers'}>
          <SurveyTriggersEditor
            triggers={triggers} invalidList={triggerList !== undefined && !Array.isArray(triggerList)}
            questions={triggerQuestions} answers={triggerAnswers} sources={getRuleSources({})} scope={globalScope}
            references={globalReferences} version={fieldsVersion}
            onChange={(index, definition) => changeRuleList('triggers', index, definition)} onOpenJson={openJsonTab}
          />
        </fieldset>
        <fieldset className="fq-editor-controls" disabled={readOnly} hidden={ruleView !== 'calculations'}>
          <SurveyCalculationsEditor
            list={calculationList} calculations={calculations} scope={calculationScope} references={globalReferences} version={fieldsVersion}
            getUsages={(name, index) => getCalculationUsages(preservedExpressions, triggerList, name, index, conditions, ruleTargets)}
            onChange={(index, definition) => changeRuleList('calculatedValues', index, definition)} onOpenJson={openJsonTab}
          />
        </fieldset>
      </EditorTabPanel>
      <EditorTabPanel headingId={headingId} name="theme" active={activeTab} visible={showTab('theme')}>
        <SurveyThemeEditor value={draft.properties[surveyThemeKey]} onChange={changeTheme} readOnly={readOnly} />
      </EditorTabPanel>
      <EditorTabPanel headingId={headingId} name="translations" active={activeTab} visible={showTab('translations')}>
        <SurveyTranslationsEditor draft={draft} elements={elements} onRemoveLocale={removeTranslationLocale} readOnly={readOnly}
          onChange={(next, fromInput) => setPages(next.pages, { properties: next.properties, fromInput })} />
      </EditorTabPanel>
      <EditorTabPanel headingId={headingId} name="json" active={activeTab} visible={showTab('json')}>
        <SurveyJsonEditor
          document={currentDocument} onApply={applyJson} onExportForCreator={exportCreatorJson}
          readOnly={readOnly} canEdit={canEdit} Editor={configuration.jsonEditor}
        />
      </EditorTabPanel>

      {context && customTabs.map(({ name, component: Component }) => (
        <EditorTabPanel key={name} headingId={headingId} name={name} active={activeTab} visible>
          <Component {...context} />
        </EditorTabPanel>
      ))}
      <p className="fq-editor-status" role="status">{announcement}</p>
      <dialog
        className="fq-delete-dialog"
        ref={changeDialog}
        aria-labelledby={`${headingId}-change-title`}
        aria-describedby={`${headingId}-change-description`}
        onCancel={(event) => {
          event.preventDefault();
          finishChange(false);
        }}
      >
        {pendingChange && (
          <>
            <h2 id={`${headingId}-change-title`}>{pendingChange.title}</h2>
            <div id={`${headingId}-change-description`}>
              {pendingChange.description && <p>{pendingChange.description}</p>}
              {(pendingChange.affected.length > 0 || hasComplexConditions) && (
                <>
                  <p>{hasComplexConditions
                    ? t('Les références en lecture seule signalées ci-dessous empêchent cette modification.')
                    : pendingChange.destructive
                      ? t('Les conditions suivantes seront retirées.')
                      : t('Les règles suivantes seront mises à jour.')}
                  </p>
                  <ul>
                    {pendingChange.affected.map(({ target, property }) => {
                      const ruleTarget = ruleTargets.find(({ definition }) => definition === target);
                      return (
                        <li key={ruleTarget?.id + '-' + property}>
                          {ruleTarget?.title}{property !== 'visibleIf' && ' · ' + questionConditionLabels[property]}
                        </li>
                      );
                    })}
                    {pendingChange.preserved?.map((label, index) => (
                      <li key={`${label}-${index}`}>{label} {t('· lecture seule')}</li>
                    ))}
                  </ul>
                </>
              )}
              {!hasComplexConditions && !!pendingChange.renameEndings?.length && (
                <>
                  <p>{t('Les références de fin de formulaire suivront la clé de réponse.')}</p>
                  <ul>{pendingChange.renameEndings.map(path => <li key={path}>{path}</li>)}</ul>
                </>
              )}
              {!hasComplexConditions && !!pendingChange.triggers?.length && (
                <>
                  <p>{pendingChange.destructive
                    ? t('Les déclencheurs suivants seront conservés. Vérifiez leurs références dans Règles.')
                    : t('Les déclencheurs suivants utilisent cette question.')}</p>
                  <ul>{pendingChange.triggers.map(({ index, label }) => <li key={index}>{label}</li>)}</ul>
                </>
              )}
            </div>
            <div className="fq-editor-actions">
              <button className="fq-editor-button" type="button" onClick={() => finishChange(false)}>
                {hasComplexConditions ? t('Fermer') : t('Annuler')}
              </button>
              {!hasComplexConditions && (
                <button
                  className={`fq-editor-button${pendingChange.destructive ? ' fq-editor-danger' : ''}`}
                  type="button"
                  onClick={() => finishChange(true)}
                >
                  {t(pendingChange.label)}
                </button>
              )}
            </div>
          </>
        )}
      </dialog>
      {preview && (
        <SurveyLocales locales={preview.locales}>
          <FormPreview {...preview} onPreviewModel={extensions?.onPreviewModel} configuration={configuration.preview} onClose={closePreview} />
        </SurveyLocales>
      )}
    </section>
  );
}

function EditorTabPanel({ headingId, name, active, visible, className, children }: {
  headingId: string;
  name: string;
  active?: string;
  visible: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useEditorLocalization();
  const deferred = name === 'theme' || name === 'translations';
  // Keep local edits when leaving a panel after the first visit.
  const [visited, setVisited] = useState(false);
  if (deferred && active === name && !visited) setVisited(true);
  if (!visible) return null;
  const id = `${headingId}-${name}`;
  return (
    <div className={className} id={id} role="tabpanel" aria-labelledby={id + '-tab'} tabIndex={0} hidden={active !== name}>
      {deferred ? visited && (
        <Suspense fallback={<p role="status">{t('Chargement…')}</p>}>{children}</Suspense>
      ) : children}
    </div>
  );
}

function FormTitleEditor({ title, references, onSave }: {
  title: string;
  references: SurveyReferenceOptions;
  onSave: (title: string) => void;
}) {
  const { t } = useEditorLocalization();
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(title);
  const [dialogOpen, setDialogOpen] = useState(false);

  useLayoutEffect(() => {
    if (dialogOpen) {
      dialog.current?.showModal();
      input.current?.select();
    }
  }, [dialogOpen]);

  function open() {
    setText(title);
    setDialogOpen(true);
  }

  function save() {
    onSave(text.trim());
    dialog.current?.close();
  }

  return (
    <>
      <button className="fq-editor-button" type="button" aria-haspopup="dialog" onClick={open}>{t('Modifier le titre')}</button>
      <dialog className="fq-delete-dialog" ref={dialog} aria-labelledby={headingId} onClose={() => setDialogOpen(false)}>
        <div className="fq-editor-fields">
          <h2 id={headingId}>{t('Modifier le titre')}</h2>
          <SurveyReferenceField
            label={t('Titre du formulaire')} inputRef={input} value={text} onChange={setText} references={references} onEnter={save}
          />
          <div className="fq-editor-actions">
            <button className="fq-editor-button" type="button" onClick={() => dialog.current?.close()}>{t('Annuler')}</button>
            <button className="fq-editor-button fq-editor-primary" type="button" onClick={save}>{t('Appliquer')}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function SaveStatus({ status, readOnly }: { status: FormesquisseSaveStatus; readOnly: boolean }) {
  const { t } = useEditorLocalization();
  const messages = {
    saving: 'Enregistrement en cours…',
    saved: 'Brouillon enregistré',
    error: 'Échec de l’enregistrement du brouillon.',
  };

  return (
    <div className="fq-save-status" data-state={status.state}>
      <span role="status">{status.state === 'error' ? status.message ?? t(messages.error) : t(messages[status.state])}</span>
      {status.state === 'error' && (
        <button className="fq-editor-button" type="button" disabled={readOnly} onClick={status.onRetry}>{t('Réessayer')}</button>
      )}
    </div>
  );
}

function SidePanel({ id, path, selectionKey, placement, visibility, title, closeLabel, expanded, closeRef, onClose, readOnly, children }: {
  id: string;
  path?: string;
  selectionKey?: string;
  placement: SidePanelName;
  visibility: 'auto' | 'collapsible';
  title: string;
  closeLabel: string;
  expanded: boolean;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  readOnly: boolean;
  children: ReactNode;
}) {
  const { t } = useEditorLocalization();
  const { active } = useDndContext();
  const clearSearch = useRef<HTMLButtonElement>(null);
  return (
    <aside
      id={id}
      className="fq-editor-panel fq-editor-side-panel"
      aria-labelledby={`${id}-title`}
      data-placement={placement}
      data-visibility={visibility}
      data-expanded={expanded || undefined}
      onKeyDown={(event) => {
        if (active || event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
        if (clearSearch.current) {
          event.preventDefault();
          clearSearch.current.click();
        } else if (expanded && closeRef.current?.getClientRects().length) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="fq-side-panel-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <button
          className="fq-editor-button fq-panel-close"
          type="button"
          ref={expanded ? closeRef : undefined}
          aria-label={closeLabel}
          onClick={onClose}
        >
          {t('Fermer')}
        </button>
      </div>
      {path && <div className="fq-selection-path">{path}</div>}
      {placement === 'properties' ? (
        <SearchableProperties clearRef={clearSearch} key={selectionKey} readOnly={readOnly}>{children}</SearchableProperties>
      ) : <fieldset className="fq-editor-controls" disabled={readOnly}>{children}</fieldset>}
    </aside>
  );
}

function EmptyPage({ page, onAdd }: { page: Page; onAdd?: () => void }) {
  const { t } = useEditorLocalization();
  const { isOver, setNodeRef } = useDroppable({ id: `empty-${page.id}`, data: { containerId: getContainerId(page) } });
  return (
    <div ref={setNodeRef} className="fq-editor-empty-page" data-drop-target={isOver || undefined}>
      {onAdd ? <>
        <span>{t('Ajoutez une question ou un panneau depuis la palette.')}</span>
        <button type="button" className="fq-editor-button" onClick={onAdd}>{t('Ajouter une question')}</button>
      </> : t('Cette page est vide.')}
    </div>
  );
}

function PageButton({ page, active, onSelect }: { page: Page; active: boolean; onSelect: () => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: getContainerId(page) });

  return (
    <button
      className="fq-editor-button fq-page-button"
      type="button"
      aria-current={active ? 'page' : undefined}
      data-drop-target={isOver || undefined}
      ref={setNodeRef}
      onClick={onSelect}
    >
      {getPageTitle(page)}
    </button>
  );
}

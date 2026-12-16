import { getQuestionTitle } from './question-types.js';
import { getPageTitle, isDynamicPanel, isPanel } from './survey-document.js';
import type { Container, ElementEntry, Page, PanelEntry } from './survey-document.js';

export interface ContainerLocation {
  container: Container;
  page: Page;
  panels: PanelEntry[];
  templates: PanelEntry[];
}

export interface ElementLocation {
  entry: ElementEntry;
  index: number;
  parent: ContainerLocation;
}

export function getSurveyLayout(pages: Page[]) {
  const containers: ContainerLocation[] = [];
  const elements: ElementLocation[] = [];

  function visit(parent: ContainerLocation) {
    containers.push(parent);
    parent.container.elements.forEach((entry, index) => {
      elements.push({ entry, index, parent });
      if (isPanel(entry)) visit({
        container: entry,
        page: parent.page,
        panels: [...parent.panels, entry],
        templates: isDynamicPanel(entry) ? [...parent.templates, entry] : parent.templates,
      });
    });
  }

  for (const page of pages) visit({ container: page, page, panels: [], templates: [] });
  return { containers, elements };
}

export function getContainerId(container: Container) {
  return `${isPanel(container) ? 'panel' : 'page'}-${container.id}`;
}

// Resolve the anchor against the current layout, even if the document
// changed during the drag. Never append silently when an anchor disappeared.
export function getPaletteInsertion(
  elements: ElementLocation[],
  containers: ContainerLocation[],
  target: string | { anchor: number; side: 'before' | 'after' },
) {
  if (typeof target === 'string') {
    const destination = containers.find(({ container }) => getContainerId(container) === target);
    if (destination) return { destination, position: destination.container.elements.length };
    return;
  }

  const anchor = elements.find(({ entry }) => entry.id === target.anchor);
  if (anchor) return { destination: anchor.parent, position: anchor.index + (target.side === 'after' ? 1 : 0) };
}

export function getContainerPath({ page, panels }: ContainerLocation) {
  return [getPageTitle(page), ...panels.map(({ definition }) => getQuestionTitle(definition))].join(' › ');
}

export function getElementRows(elements: ElementEntry[]) {
  const rows: ElementEntry[][] = [];
  for (const entry of elements) {
    const row = rows.at(-1);
    if (row && entry.definition.startWithNewLine === false) row.push(entry);
    else rows.push([entry]);
  }
  return rows;
}

export function mapSurveyContainers(pages: Page[], update: (container: Container) => ElementEntry[]) {
  function visit<T extends Container>(container: T): T {
    const elements = update(container).map((entry) => isPanel(entry) ? visit(entry) : entry);
    if (elements.length === container.elements.length && elements.every((entry, index) => entry === container.elements[index])) {
      return container;
    }
    return { ...container, elements };
  }

  return pages.map(visit);
}

export function canMoveInto({ entry, parent }: ElementLocation, destination: ContainerLocation) {
  return parent.templates.at(-1) === destination.templates.at(-1) && destination.panels.every((panel) => panel !== entry);
}

export function moveSurveyElement(pages: Page[], source: ElementLocation, destination: ContainerLocation, position: number) {
  const origin = source.parent.container;
  const target = destination.container;
  const sameContainer = origin === target;
  const lastPosition = target.elements.length - (sameContainer ? 1 : 0);
  if (!canMoveInto(source, destination) || position < 0 || position > lastPosition || (sameContainer && position === source.index)) {
    return;
  }

  const originElements = origin.elements.filter((entry) => entry !== source.entry);
  const targetElements = sameContainer ? originElements : [...target.elements];
  targetElements.splice(position, 0, source.entry);

  return {
    pages: mapSurveyContainers(pages, (container) => {
      if (container === target) return targetElements;
      if (container === origin) return originElements;
      return container.elements;
    }),
    count: targetElements.length,
  };
}

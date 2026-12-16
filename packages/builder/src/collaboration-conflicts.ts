import type { FormesquisseSnapshot } from './collaboration.js';
import { checkStructure, sameLayout, walk } from './collaboration-structure.js';
import { isSurveyObject } from './question-types.js';
import type { ElementEntry, Page } from './survey-document.js';
import { toSurveySchema } from './survey-document.js';

export interface FormesquisseConflict {
  id: number;
  path: string[];
  base: FormesquisseSnapshot;
  proposal: Pick<FormesquisseSnapshot, 'document' | 'structure'>;
  accepted: FormesquisseSnapshot;
}

type Version = FormesquisseConflict['proposal'];

// Restore only a missing subtree, anchored to a surviving sibling or its parent.
function restore(proposal: Version, accepted: Version, id: string) {
  function index(version: Version) {
    const ids = version.structure!;
    const draft = checkStructure(version.document, ids);
    const entries = new Map<string, Page | ElementEntry>();
    const parents = new Map<string, string | undefined>();
    const identities = new Map<Page | ElementEntry, string>();
    walk(draft, (entry, parent) => {
      const position = entries.size;
      entries.set(ids[position], entry);
      identities.set(entry, ids[position]);
      parents.set(ids[position], ids[parent]);
      return position;
    });
    return { draft, entries, identities, parents };
  }
  const source = index(proposal);
  const target = index(accepted);
  // A child edit may be the only conflict when the entire panel disappeared.
  let ancestor = source.parents.get(id);
  while (ancestor && !target.entries.has(ancestor)) {
    id = ancestor;
    ancestor = source.parents.get(id);
  }
  const item = source.entries.get(id);
  const parent = source.parents.get(id);
  if (!item || 'properties' in item || !parent || target.entries.has(id)) return;
  const from = source.entries.get(parent);
  const to = target.entries.get(parent);
  if (!from || !to || !('elements' in from) || !('elements' in to)) return;
  const next = from.elements.slice(from.elements.indexOf(item) + 1)
    .map(entry => target.entries.get(source.identities.get(entry)!))
    .find(entry => entry && 'definition' in entry && to.elements.includes(entry));
  to.elements.splice(next && 'definition' in next ? to.elements.indexOf(next) : to.elements.length, 0, item);
  const structure: string[] = [];
  walk(target.draft, entry => structure.push(target.identities.get(entry) ?? source.identities.get(entry)!) - 1);
  const document = toSurveySchema(target.draft);
  try { checkStructure(document, structure); } catch { return; }
  const subtree = toSurveySchema({ properties: {}, pages: [{ id: 1, properties: {}, elements: [item] }], singlePage: 'elements' });
  return { candidate: { document, structure }, id, subtree: child(subtree.elements, '0') };
}

// Resolve a session identity in each revision separately. Never reuse a field index after a move.
function locate(version: Version, path: string[]) {
  if (!version.structure) {
    const names: string[] = [];
    let node: unknown = version.document;
    for (const key of path) {
      node = child(node, key);
      if (isSurveyObject(node) && typeof node.name === 'string') names.push(node.name);
    }
    return { root: version.document, keys: path, names, document: () => version.document };
  }
  const draft = checkStructure(version.document, version.structure);
  const [id, section, ...keys] = path;
  if (id === 'props') return { root: draft.properties, keys: path.slice(1), names: [], document: () => toSurveySchema(draft) };
  const index = version.structure.indexOf(id);
  const labels: string[][] = [];
  let root;
  walk(draft, (entry, parent) => {
    const props = 'properties' in entry ? entry.properties : entry.definition;
    const label = String(props.name ?? props.title ?? '#' + (labels.length + 1));
    if (labels.length === index) root = props;
    return labels.push([...(labels[parent] ?? []), label]) - 1;
  });
  return { root, keys: section === 'props' ? keys : [], names: labels[index], document: () => toSurveySchema(draft) };
}

function child(node: unknown, key: string): unknown {
  if (Array.isArray(node)) return node[Number(key)];
  return isSurveyObject(node) && Object.hasOwn(node, key) ? node[key] : undefined;
}

export function compareConflict(conflict: FormesquisseConflict) {
  const { base, proposal, accepted, path } = conflict;
  const versions = [base, proposal, structuredClone(accepted)];
  const locations = versions.map(version => locate(version, path));
  const [before, ours, theirs] = locations;
  const keys = ours.keys;
  const names = [...(theirs.names ?? ours.names ?? before.names ?? [])];
  const nested = base.structure ? keys : keys.slice(keys.reduce((offset, key, index) => /^\d+$/.test(key) ? index + 1 : offset, 0));
  if (nested.length > 1) names.push(...nested.slice(0, -1));
  const values = locations.map(({ root }) => keys.reduce<unknown>(child, root));
  // Legacy paths are positional. Require a full comparison if the layout changed.
  const positional = !base.structure && keys.some(key => /^\d+$/.test(key));
  const stable = !positional || sameLayout(proposal.document, accepted.document)
    && locations.every(item => JSON.stringify(item.names) === JSON.stringify(ours.names));
  const key = keys.at(-1);
  const parent = keys.slice(0, -1).reduce<unknown>(child, theirs.root);
  if (key && stable && ours.root && isSurveyObject(parent) && key !== 'name' && key !== 'valueName') {
    if (values[1] === undefined) delete parent[key];
    else Object.defineProperty(parent, key, { value: values[1], enumerable: true, configurable: true });
    return {
      names, property: key, values, wholeDocument: false,
      candidate: { document: theirs.document(), structure: accepted.structure },
    };
  }
  if (proposal.structure?.includes(path[0]) && accepted.structure && !theirs.root) {
    const restored = restore(proposal, accepted, path[0]);
    if (restored) {
      const original = base.structure?.includes(restored.id) ? restore(base, accepted, restored.id) : undefined;
      return {
        names: locate(proposal, [restored.id]).names ?? names, property: 'restore',
        values: [original?.subtree, restored.subtree, undefined], wholeDocument: false, candidate: restored.candidate,
      };
    }
  }
  // An ambiguous tree cannot safely be patched by index. Display the exact scope before replacement.
  return {
    names, property: path.at(-1) === 'order' ? 'order' : 'structure',
    values: [base.document, proposal.document, accepted.document], wholeDocument: true, candidate: proposal,
  };
}

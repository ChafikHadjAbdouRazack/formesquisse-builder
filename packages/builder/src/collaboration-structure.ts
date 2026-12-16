import { answerName, inspectEndings, remapEndings } from './survey-endings.js';
import { remap } from './page-actions.js';
import { isPanel, parseSurveyDocument } from './survey-document.js';
import type { ElementEntry, Page, SurveyDraft } from './survey-document.js';
import type { SurveyObject } from './question-types.js';

export function walk(draft: SurveyDraft, visit: (entry: Page | ElementEntry, parent: number) => number) {
  function descend(entry: Page | ElementEntry, parent: number) {
    const index = visit(entry, parent);
    if ('elements' in entry) for (const child of entry.elements) descend(child, index);
  }
  for (const page of draft.pages) descend(page, -1);
}

export function draftKeys(draft: SurveyDraft) {
  const keys: string[] = [];
  walk(draft, entry => keys.push(('properties' in entry ? 'p' : 'e') + entry.id) - 1);
  return keys;
}

export function createFormesquisseStructure(document: SurveyObject) {
  return draftKeys(parseSurveyDocument(JSON.stringify(document))).map(() => crypto.randomUUID());
}

// A bare edit can only update properties. Reordering must carry provenance.
export function sameLayout(previous: SurveyObject, next: SurveyObject) {
  function layout(document: SurveyObject) {
    const shape: unknown[] = [];
    walk(parseSurveyDocument(JSON.stringify(document)), (entry, parent) => {
      const props = 'properties' in entry ? entry.properties : entry.definition;
      return shape.push([parent, props.name, props.type]) - 1;
    });
    return JSON.stringify(shape);
  }
  return layout(previous) === layout(next);
}

export function checkStructure(document: SurveyObject, ids: string[]) {
  const draft = parseSurveyDocument(JSON.stringify(document));
  if (!Array.isArray(ids) || ids.length !== draftKeys(draft).length || new Set(ids).size !== ids.length
    || ids.some(id => typeof id !== 'string' || !id.trim())) throw new Error('Identités de session invalides.');
  return draft;
}

interface Row {
  parent: string;
  kind: 'page' | 'panel' | 'field';
  key?: string;
  props: SurveyObject;
}

function flatten(document: SurveyObject, ids: string[]) {
  const draft = checkStructure(document, ids);
  const endings = inspectEndings(draft);
  const rows = new Map<string, Row>();
  const lists = new Map<string, string[]>();
  walk(draft, (entry, index) => {
    const parent = ids[index] ?? '';
    const position = rows.size;
    const id = ids[position];
    const list = lists.get(parent) ?? [];
    list.push(id);
    lists.set(parent, list);
    rows.set(id, {
      parent, kind: 'properties' in entry ? 'page' : isPanel(entry) ? 'panel' : 'field',
      key: 'elementsKey' in entry ? entry.elementsKey : undefined,
      props: 'properties' in entry ? entry.properties : entry.definition,
    });
    return position;
  });
  return { rows, lists, endings, root: { props: draft.properties, single: draft.singlePage } };
}

type Tree = ReturnType<typeof flatten>;
type Merge = (base: unknown, local: unknown, remote: unknown, path: string[], conflicts: string[][]) => unknown;

// Use surviving siblings as anchors. Preserve each author's insertion runs,
// breaking ties by the first session id, independently of commit order.
function order(parent: string, members: Set<string>, trees: Tree[], conflicts: string[][]) {
  const lists = trees.map(tree => (tree.lists.get(parent) ?? []).filter(id => members.has(id)));
  const common = new Set(lists[0].filter(id => trees.every(tree => tree.rows.get(id)?.parent === parent)));
  const [base, local, remote] = lists.map(list => list.filter(id => common.has(id)));
  const same = (a: string[], b: string[]) => a.every((id, i) => id === b[i]);
  const anchors = same(base, remote) ? local : remote;
  if (!same(base, remote) && !same(base, local) && !same(local, remote)) {
    // Combine independent inversions. A cycle cannot have distinct ranks.
    const [left, right] = [local, remote].map(list => new Map(list.map((id, i) => [id, i])));
    const rank = base.map(() => 0);
    let ambiguous = false;
    for (let i = 0; i < base.length; i++) {
      for (let j = i + 1; j < base.length; j++) {
        const l = left.get(base[i])! > left.get(base[j])!;
        const r = right.get(base[i])! > right.get(base[j])!;
        if (l && r && [base[i], base[j]].some(id => left.get(id) !== right.get(id))) ambiguous = true;
        rank[l || r ? i : j]++;
      }
    }
    if (ambiguous || new Set(rank).size !== base.length) conflicts.push([parent || 'pages', 'order']);
    else base.forEach((id, i) => { anchors[rank[i]] = id; });
  }
  // An element moved into this container by both authors must appear once.
  const remoteIds = new Set(lists[2]);
  const shared = lists[1].filter(id => !common.has(id) && remoteIds.has(id));
  if (shared.length) {
    const stable = new Set([...common, ...shared]);
    if (!same(lists[1].filter(id => stable.has(id)), lists[2].filter(id => stable.has(id)))) {
      conflicts.push([parent || 'pages', 'order']);
    }
    lists[1] = lists[1].filter(id => common.has(id) || !remoteIds.has(id));
  }
  const runs = new Map<string, string[][]>();
  for (const list of lists.slice(1)) {
    let run: string[] = [];
    for (const id of [...list, '']) {
      if (id && !common.has(id)) run.push(id);
      else if (run.length) {
        const group = runs.get(id) ?? [];
        group.push(run);
        runs.set(id, group);
        run = [];
      }
    }
  }
  const result = new Set<string>();
  for (const id of [...anchors, '']) {
    const group = runs.get(id) ?? [];
    for (const run of group.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
      for (const child of run) result.add(child);
    }
    if (id) result.add(id);
  }
  return [...result];
}

// A reorder does not change the row itself. Check its relative position
// before accepting a concurrent deletion of that row.
function reordered(id: string, parent: string, base: Tree, other: Tree) {
  const siblings = base.lists.get(parent)!;
  const next = other.lists.get(parent) ?? [];
  const position = next.indexOf(id);
  if (position < 0) return false;
  const preceding = new Set(next.slice(0, position));
  const original = siblings.indexOf(id);
  return siblings.some((key, index) => other.rows.get(key)?.parent === parent && preceding.has(key) !== (index < original));
}

interface Version { document: SurveyObject; structure: string[] }

export function mergeStructure(base: Version, local: Version, remote: Version, merge: Merge, conflicts: string[][]): Version {
  const trees = [base, local, remote].map(v => flatten(v.document, v.structure));
  const [before, ours, theirs] = trees;
  const fallback = () => {
    conflicts.push(['structure']);
    return remote;
  };
  const rows = new Map<string, Row>();
  const children = new Map<string, Set<string>>();
  const names = new Set<string>();
  const aliases = new Set<string>();
  // Bind references before merging properties. A copied question has a
  // separate identity even if both designers generated the same name.
  const tokens = new Map<string, string>();
  const prefix = crypto.randomUUID() + '-';
  for (const tree of trees) {
    const bindings = new Map<string, string>();
    const answers = new Map<string, string>();
    // Endings read global answer keys. Template-local fields are not roots.
    const templates = new Set<string>();
    for (const [id, row] of tree.rows) {
      const inTemplate = templates.has(row.parent);
      if (inTemplate || row.props.type === 'paneldynamic') templates.add(id);
      if (row.kind === 'page' || typeof row.props.name !== 'string') continue;
      const name = row.props.name.toLowerCase();
      if (bindings.has(name)) return fallback();
      if (typeof row.props.valueName === 'string' && row.props.valueName.toLowerCase() !== name) {
        aliases.add(row.props.valueName.toLowerCase());
      }
      if (!tokens.has(id)) tokens.set(id, prefix + tokens.size);
      bindings.set(name, tokens.get(id)!);
      if (!inTemplate && (row.kind === 'field' || row.props.type === 'paneldynamic')) {
        answers.set(answerName(row.props).toLowerCase(), tokens.get(id)!);
      }
    }
    if ([...aliases].some(alias => bindings.has(alias))) return fallback();
    if (tree.endings.some(item => item.ambiguous.length || item.invalid)) return fallback();
    tree.root.props = remapEndings(remap(tree.root.props, bindings), answers);
    for (const row of tree.rows.values()) row.props = remap(row.props, bindings);
  }
  const resolved = new Map<string, string>();
  for (const id of new Set([...theirs.rows.keys(), ...ours.rows.keys()])) {
    const [b, l, r] = trees.map(tree => tree.rows.get(id));
    if (!b && l && r) return fallback();
    if (b && ((l && l.kind !== b.kind) || (r && r.kind !== b.kind))) return fallback();
    const deletionConflict = b && (!l || !r) && reordered(id, b.parent, before, l ? ours : theirs);
    if (deletionConflict) conflicts.push([id, 'order']);
    const row = deletionConflict ? r : merge(b, l, r, [id], conflicts) as Row | undefined;
    if (!row) continue;
    // A rejected local deletion must not silently delete the accepted panel's children.
    if (b && !l && theirs.lists.has(id)) return remote;
    rows.set(id, row);
    const group = children.get(row.parent) ?? new Set();
    group.add(id);
    children.set(row.parent, group);
    const name = row.props.name;
    if (typeof name !== 'string') continue;
    const scope = row.kind === 'page' ? 'page:' : 'element:';
    let unique = name;
    let suffix = 2;
    while (names.has(scope + unique.toLowerCase())) {
      if (b || r || row.props.valueName) return fallback();
      unique = name + '_' + suffix++;
    }
    if (row.kind !== 'page' && aliases.has(unique.toLowerCase())) return fallback();
    names.add(scope + unique.toLowerCase());
    row.props = { ...row.props, name: unique };
    if (row.kind !== 'page') resolved.set(tokens.get(id)!, unique);
  }
  const root = merge(before.root, ours.root, theirs.root, [], conflicts) as Tree['root'];
  const structure: string[] = [];
  const answers = new Map<string, string>();
  function build(parent: string): SurveyObject[] {
    return order(parent, children.get(parent) ?? new Set(), trees, conflicts).map(id => {
      structure.push(id);
      const row = rows.get(id)!;
      const props = remap(row.props, resolved);
      const token = tokens.get(id);
      if (token) answers.set(token, answerName(props));
      if (!row.key && !children.has(id)) return props;
      const key = row.key ?? (props.type === 'paneldynamic' ? 'templateElements' : 'elements');
      return { ...props, [key]: build(id) };
    });
  }
  const pages = build('');
  if (structure.length !== rows.size || !pages.length || (root.single && pages.length !== 1)) return fallback();
  const document = { ...remapEndings(remap(root.props, resolved), answers), ...(root.single ? pages[0] : { pages }) };
  if (JSON.stringify(document).includes(prefix)) return fallback();
  try {
    const merged = checkStructure(document, structure);
    if (inspectEndings(merged).some(item => item.ambiguous.length)) return fallback();
  } catch { return fallback(); }
  return { document, structure };
}

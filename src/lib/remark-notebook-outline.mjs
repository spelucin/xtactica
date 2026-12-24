// xTactica — remark plugin: esquema de la ficha ("En esta ficha").
//
// Recorre los hijos de primer nivel del MDX en orden y:
//  1. Fija ids legibles en los `##` (resolviendo <EntityMark> a su nombre real).
//  2. Inyecta ids estables en los bloques semánticos del cuaderno
//     (pregunta, figuras interactivas, trampas, lectura de vestuario).
//  3. Expone el resultado en `remarkPluginFrontmatter.outline` para que el
//     layout pinte breadcrumbs y tabla de contenidos sin JavaScript.

import GithubSlugger from 'github-slugger';

/**
 * @typedef {'section' | 'question' | 'interactive' | 'traps' | 'takeaway'} OutlineKind
 * @typedef {{ kind: OutlineKind, id: string, label: string, crumb: string, meta?: string }} OutlineItem
 */

/** Etiqueta legible para cada isla interactiva que vive dentro de <FigureFrame>. */
export const INTERACTIVE_LABELS = {
  ZoneExplorer: 'Explorador de zonas',
  CoordinateConverter: 'Conversor de coordenadas',
  XTGridExplorer: 'Rejilla de Expected Threat',
  SpatialBlockExplorer: 'Explorador de bloque defensivo',
  DefensiveMap: 'Mapa de acciones defensivas',
  FormationFamilyExplorer: 'Familias de formación',
  PhaseShapeToggle: 'Forma con y sin balón',
  MatchupOverlay: 'Superposición de emparejamientos',
  CompactnessExplorer: 'Explorador de compacidad',
  PassNetwork: 'Red de pases',
  RoleTaxonomyStage: 'Taxonomía de roles',
  RoleAssignmentDemo: 'Asignación de roles',
  RoleDossier: 'Dosier de roles',
  RoleDuelCompare: 'Duelo de roles',
  RoleScatterMap: 'Mapa de dispersión de roles',
  ProgressionFlowExplorer: 'Flujo de progresión',
  ShotCreationExplorer: 'Creación y finalización',
  PressingBlockExplorer: 'Presión y altura del bloque',
  TransitionExplorer: 'Explorador de transiciones',
  SetPieceExplorer: 'Explorador de balón parado',
};

export const RESERVED_IDS = ['pregunta', 'trampas', 'lectura-de-vestuario', 'fuentes'];

const getAttr = (node, name) => {
  const attr = node.attributes?.find((a) => a.type === 'mdxJsxAttribute' && a.name === name);
  if (!attr) return undefined;
  return typeof attr.value === 'string' ? attr.value : undefined;
};

const setIdAttr = (node, id) => {
  node.attributes ??= [];
  const existing = getAttr(node, 'id');
  if (existing) return existing;
  node.attributes.push({ type: 'mdxJsxAttribute', name: 'id', value: id });
  return id;
};

/** Texto plano de un nodo inline MDX, resolviendo <EntityMark id="..."> al nombre real. */
const inlineText = (node, entities) => {
  if (!node) return '';
  switch (node.type) {
    case 'text':
    case 'inlineCode':
    case 'inlineMath':
      return node.value ?? '';
    case 'mdxTextExpression': {
      // {' '} y literales simples de cadena
      const m = /^\s*(['"`])(.*)\1\s*$/s.exec(node.value ?? '');
      return m ? m[2] : '';
    }
    case 'mdxJsxTextElement':
    case 'mdxJsxFlowElement':
      if (node.name === 'EntityMark') {
        const label = getAttr(node, 'label');
        if (label) return label;
        const id = getAttr(node, 'id');
        return (id && entities?.[id]?.name) || '';
      }
      break;
    default:
      break;
  }
  return (node.children ?? []).map((child) => inlineText(child, entities)).join('');
};

const SKIP_PROSE_TYPES = new Set([
  'mdxjsEsm',
  'code',
  'html',
  'yaml',
  'definition',
  'footnoteDefinition',
]);

const collectProseText = (node, entities, parts = []) => {
  if (!node || SKIP_PROSE_TYPES.has(node.type)) return parts;
  switch (node.type) {
    case 'text':
    case 'inlineCode':
      parts.push(node.value ?? '');
      return parts;
    case 'mdxTextExpression': {
      const m = /^\s*(['"`])(.*)\1\s*$/s.exec(node.value ?? '');
      if (m) parts.push(m[2]);
      return parts;
    }
    case 'mdxJsxTextElement':
    case 'mdxJsxFlowElement':
      if (node.name === 'EntityMark') {
        const label = getAttr(node, 'label');
        const id = getAttr(node, 'id');
        parts.push(label || (id && entities?.[id]?.name) || '');
        return parts;
      }
      break;
    default:
      break;
  }
  for (const child of node.children ?? []) collectProseText(child, entities, parts);
  return parts;
};

const countWords = (text) => (text.match(/[^\W_]+(?:['’-][^\W_]+)*/gu) ?? []).length;

const findFirst = (node, predicate) => {
  for (const child of node.children ?? []) {
    if (predicate(child)) return child;
    const nested = findFirst(child, predicate);
    if (nested) return nested;
  }
  return undefined;
};

const countTraps = (node) => {
  const list = findFirst(
    node,
    (n) => n.type === 'list' || (n.type === 'mdxJsxFlowElement' && (n.name === 'ul' || n.name === 'ol'))
  );
  if (!list) return 0;
  if (list.type === 'list') return list.children.length;
  return list.children.filter((c) => c.type === 'mdxJsxFlowElement' && c.name === 'li').length;
};

const isIsland = (n) =>
  n.type === 'mdxJsxFlowElement' &&
  (n.attributes ?? []).some((a) => a.type === 'mdxJsxAttribute' && a.name?.startsWith('client:'));

const normalize = (text) => text.replace(/\s+/g, ' ').trim();

/** @param {{ entities?: Record<string, { name: string }> }} [options] */
export function remarkNotebookOutline(options = {}) {
  const { entities = {} } = options;

  return (tree, file) => {
    const slugger = new GithubSlugger();
    RESERVED_IDS.forEach((id) => slugger.slug(id));

    /** @type {OutlineItem[]} */
    const outline = [];

    for (const node of tree.children ?? []) {
      if (node.type === 'heading' && node.depth === 2) {
        const label = normalize(inlineText(node, entities));
        if (!label) continue;
        const id = slugger.slug(label).replace(/-+$/, '');
        node.data ??= {};
        node.data.hProperties = { ...(node.data.hProperties ?? {}), id };
        outline.push({ kind: 'section', id, label, crumb: label });
        continue;
      }

      if (node.type !== 'mdxJsxFlowElement') continue;

      switch (node.name) {
        case 'AnalystQuestion': {
          const id = setIdAttr(node, 'pregunta');
          outline.push({
            kind: 'question',
            id,
            label: getAttr(node, 'label') ?? 'La pregunta del analista',
            crumb: 'Pregunta',
          });
          break;
        }
        case 'FigureFrame': {
          const figureNumber = getAttr(node, 'figureNumber') ?? '';
          const num = figureNumber.replace(/^\s*figura\s*/i, '').trim();
          const island = findFirst(node, isIsland);
          const fallback = num ? `Figura ${num}` : 'Figura interactiva';
          const label =
            getAttr(node, 'tocLabel') ?? (island && INTERACTIVE_LABELS[island.name]) ?? fallback;
          const base = num ? `interactivo-${num.replace(/[^\w]+/g, '-')}` : 'interactivo';
          const id = setIdAttr(node, slugger.slug(base));
          outline.push({
            kind: 'interactive',
            id,
            label,
            crumb: num ? `Interactivo · Fig. ${num}` : 'Interactivo',
            meta: num ? `Fig. ${num}` : undefined,
          });
          break;
        }
        case 'MetricTraps': {
          const id = setIdAttr(node, 'trampas');
          const count = countTraps(node);
          outline.push({
            kind: 'traps',
            id,
            label: getAttr(node, 'title') ?? 'La métrica y sus trampas',
            crumb: 'Trampas',
            meta: count ? `${count} ${count === 1 ? 'trampa' : 'trampas'}` : undefined,
          });
          break;
        }
        case 'DressingRoomTakeaway': {
          const id = setIdAttr(node, 'lectura-de-vestuario');
          outline.push({
            kind: 'takeaway',
            id,
            label: getAttr(node, 'title') ?? 'Lectura de vestuario',
            crumb: 'Lectura de vestuario',
          });
          break;
        }
        default:
          break;
      }
    }

    const words = countWords(collectProseText(tree, entities).join(' '));

    file.data.astro ??= {};
    file.data.astro.frontmatter ??= {};
    file.data.astro.frontmatter.outline = outline;
    file.data.astro.frontmatter.readingMinutes = Math.max(1, Math.round(words / 200));
  };
}

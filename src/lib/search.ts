import type { EntityId } from '../data/entities';

export type SearchItemKind = 'sheet' | 'glossary' | 'role' | 'match' | 'dataset' | 'page';

export interface SearchIndexItem {
  id: string;
  kind: SearchItemKind;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  badge?: string;
  trap?: string;
  sheetRef?: { order: string; href: string };
  videoUrl?: string;
  videoLabel?: string;
  roleId?: string;
  entity?: EntityId;
  entities?: EntityId[];
  tags?: string[];
  keywords: string;
}

export interface SearchIndexPayload {
  generatedAt: string;
  total: number;
  items: SearchIndexItem[];
}

export const SEARCH_KIND_LABELS: Record<SearchItemKind, string> = {
  sheet: 'Fichas del cuaderno',
  glossary: 'Glosario y métricas',
  role: 'Roles y futbolistas',
  match: 'Videoteca y partidos',
  dataset: 'Datasets JSON',
  page: 'Secciones',
};

export const SEARCH_KIND_ORDER: SearchItemKind[] = [
  'sheet',
  'role',
  'glossary',
  'match',
  'dataset',
  'page',
];

const KIND_TIE_BONUS: Record<SearchItemKind, number> = {
  sheet: 6,
  role: 5,
  glossary: 4,
  match: 3,
  dataset: 2,
  page: 1,
};

/**
 * Normaliza texto para búsqueda insensible a tildes, diacríticos y mayúsculas.
 * Ej.: "Perú · Dembélé · ΔxT · Área" -> "peru · dembele · δxt · area"
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeQuery(rawQuery: string): string[] {
  const norm = normalizeSearchText(rawQuery);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

export function matchesAllTokens(haystack: string, rawQuery: string): boolean {
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return true;
  const normHaystack = normalizeSearchText(haystack);
  return tokens.every((tok) => normHaystack.includes(tok));
}

export function matchesAllTokensPreNormalized(haystackNorm: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return tokens.every((tok) => haystackNorm.includes(tok));
}

function splitWords(normText: string): string[] {
  return normText.split(/[^a-z0-9δσ]+/i).filter(Boolean);
}

function hasWordPrefix(words: string[], tok: string): boolean {
  return words.some((w) => w.startsWith(tok));
}

function hasExactWord(words: string[], tok: string): boolean {
  return words.some((w) => w === tok);
}

/**
 * Puntúa relevancia por campo para ordenar resultados en la búsqueda global Spotlight.
 * - Exige coincidencia por inicio de palabra para tokens muy cortos (<= 2 caracteres,
 *   p. ej. "xt", "xg", "cb") para evitar ruido como "xt" dentro de "extremo".
 * - Devuelve 0 si no cumple todos los tokens de la consulta.
 */
export function scoreSearchItem(item: SearchIndexItem, rawQuery: string): number {
  const normQuery = normalizeSearchText(rawQuery);
  const tokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];
  if (tokens.length === 0) return 0;

  const titleNorm = normalizeSearchText(item.title);
  const subtitleNorm = normalizeSearchText(item.subtitle);
  const badgeNorm = normalizeSearchText(item.badge ?? '');
  const tagsNorm = normalizeSearchText((item.tags ?? []).join(' '));
  const descNorm = normalizeSearchText(item.description);
  const trapNorm = normalizeSearchText(item.trap ?? '');
  const keywordsNorm = normalizeSearchText(item.keywords);

  const combined = `${titleNorm} ${subtitleNorm} ${badgeNorm} ${tagsNorm} ${descNorm} ${trapNorm} ${keywordsNorm}`;
  const combinedWords = splitWords(combined);

  for (const tok of tokens) {
    if (tok.length <= 2) {
      // Tokens cortos ("xt", "xg", "cb", "mf", "w") deben coincidir al inicio de palabra o exacto
      if (!hasWordPrefix(combinedWords, tok) && !combined.includes(`δ${tok}`)) {
        return 0;
      }
    } else if (!combined.includes(tok)) {
      return 0;
    }
  }

  const titleWords = splitWords(titleNorm);
  const subtitleWords = splitWords(subtitleNorm);
  const badgeWords = splitWords(badgeNorm);
  const tagsWords = splitWords(tagsNorm);
  const descWords = splitWords(descNorm);
  const kwWords = splitWords(keywordsNorm);

  let score = KIND_TIE_BONUS[item.kind];

  if (titleNorm === normQuery) score += 160;
  else if (titleNorm.startsWith(normQuery)) score += 110;
  else if (hasExactWord(titleWords, normQuery)) score += 95;
  else if (hasWordPrefix(titleWords, normQuery)) score += 75;
  else if (normQuery.length >= 3 && titleNorm.includes(normQuery)) score += 52;

  if (badgeNorm && (badgeNorm === normQuery || hasExactWord(badgeWords, normQuery))) {
    score += 105;
  } else if (badgeNorm && hasWordPrefix(badgeWords, normQuery)) {
    score += 60;
  }

  for (const tok of tokens) {
    if (hasExactWord(titleWords, tok)) score += 36;
    else if (hasWordPrefix(titleWords, tok)) score += 26;
    else if (tok.length >= 3 && titleNorm.includes(tok)) score += 14;

    if (hasExactWord(badgeWords, tok)) score += 32;
    else if (hasWordPrefix(badgeWords, tok)) score += 18;

    if (hasExactWord(subtitleWords, tok)) score += 18;
    else if (hasWordPrefix(subtitleWords, tok)) score += 12;
    else if (tok.length >= 3 && subtitleNorm.includes(tok)) score += 6;

    if (hasExactWord(tagsWords, tok)) score += 16;
    else if (hasWordPrefix(tagsWords, tok)) score += 10;

    if (hasWordPrefix(descWords, tok)) score += 6;
    else if (tok.length >= 3 && descNorm.includes(tok)) score += 3;

    if (hasWordPrefix(kwWords, tok)) score += 5;
    else if (tok.length >= 3 && keywordsNorm.includes(tok)) score += 2;
  }

  return score;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Resalta las coincidencias de los tokens de consulta preservando acentos y
 * mayúsculas originales del texto sin desfase de índices NFD.
 */
export function highlightMatch(text: string, rawQuery: string): HighlightSegment[] {
  const tokens = tokenizeQuery(rawQuery).filter((t) => t.length >= 2);
  if (tokens.length === 0 || !text) {
    return [{ text, match: false }];
  }

  const chars = Array.from(text);
  let normStr = '';
  const normToOrig: number[] = [];

  for (let i = 0; i < chars.length; i += 1) {
    const stripped = chars[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    for (let j = 0; j < stripped.length; j += 1) {
      normStr += stripped[j];
      normToOrig.push(i);
    }
  }

  const marked = new Array<boolean>(chars.length).fill(false);

  for (const tok of tokens) {
    let startIdx = 0;
    while (startIdx < normStr.length) {
      const found = normStr.indexOf(tok, startIdx);
      if (found === -1) break;
      const beforeChar = found > 0 ? normStr[found - 1] : ' ';
      const isWordStart = /[^a-z0-9]/.test(beforeChar);
      if (tok.length > 2 || isWordStart) {
        for (let k = found; k < found + tok.length; k += 1) {
          const origIdx = normToOrig[k];
          if (origIdx !== undefined) marked[origIdx] = true;
        }
      }
      startIdx = found + tok.length;
    }
  }

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < chars.length; i += 1) {
    const isMatch = marked[i];
    const prev = segments[segments.length - 1];
    if (prev && prev.match === isMatch) {
      prev.text += chars[i];
    } else {
      segments.push({ text: chars[i], match: isMatch });
    }
  }
  return segments;
}

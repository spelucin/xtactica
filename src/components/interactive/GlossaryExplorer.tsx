import { useEffect, useMemo, useState } from 'preact/hooks';
import { SegmentedControl } from './SegmentedControl';
import { SearchField } from './SearchField';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_CHAPTER_FILTERS,
  type GlossaryChapterCode,
  type GlossaryEntry,
} from '../../data/glossary';
import {
  highlightMatch,
  matchesAllTokensPreNormalized,
  normalizeSearchText,
  tokenizeQuery,
} from '../../lib/search';

export interface GlossaryExplorerProps {
  entries: GlossaryEntry[];
}

type ViewMode = 'topic' | 'alpha';

function getInitialLetter(term: string): string {
  const norm = normalizeSearchText(term);
  const first = norm.charAt(0).toUpperCase();
  if (/[A-Z]/.test(first)) return first;
  return '#';
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const segs = highlightMatch(text, query);
  return (
    <>
      {segs.map((seg, i) =>
        seg.match ? (
          <mark key={i} class="xt-spot__mark">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </>
  );
}

/**
 * Léxico editorial suizo de dos columnas para `/glosario`:
 * - Sin tabla de hoja de cálculo ni columna de trampas.
 * - Raíl lateral sticky con categorías y conteos vivos (o anclas A–Z).
 * - Columna principal limpia: término + enlace a ficha a la izquierda, definición respirable a la derecha.
 */
export function GlossaryExplorer({ entries }: GlossaryExplorerProps) {
  const [query, setQuery] = useState('');
  const [chapter, setChapter] = useState<'all' | GlossaryChapterCode>('all');
  const [category, setCategory] = useState<string>('Todas');
  const [viewMode, setViewMode] = useState<ViewMode>('topic');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get('q');
    if (initialQ) setQuery(initialQ);
  }, []);

  const indexed = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        haystack: normalizeSearchText(
          `${entry.term} ${entry.category} ${entry.definition} ficha ${entry.sheetOrder} cap ${entry.chapterCode}`
        ),
      })),
    [entries]
  );

  // Filtrado base (consulta + capítulo) para calcular conteos reales por categoría en el raíl
  const baseMatches = useMemo(() => {
    const tokens = tokenizeQuery(query);
    return indexed
      .filter(({ entry, haystack }) => {
        if (chapter !== 'all' && entry.chapterCode !== chapter) return false;
        return matchesAllTokensPreNormalized(haystack, tokens);
      })
      .map(({ entry }) => entry);
  }, [indexed, query, chapter]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of GLOSSARY_CATEGORIES) map.set(c, 0);
    for (const e of baseMatches) {
      map.set(e.category, (map.get(e.category) ?? 0) + 1);
    }
    return map;
  }, [baseMatches]);

  const filtered = useMemo(() => {
    if (category === 'Todas') return baseMatches;
    return baseMatches.filter((e) => e.category === category);
  }, [baseMatches, category]);

  // Agrupación por tema o por orden alfabético A–Z
  const groups = useMemo(() => {
    if (viewMode === 'topic') {
      return GLOSSARY_CATEGORIES.map((cat) => ({
        id: `cat-${normalizeSearchText(cat).replace(/\s+/g, '-')}`,
        heading: cat,
        isLetter: false,
        items: filtered.filter((e) => e.category === cat),
      })).filter((g) => g.items.length > 0);
    }

    const sorted = [...filtered].sort((a, b) =>
      normalizeSearchText(a.term).localeCompare(normalizeSearchText(b.term))
    );
    const byLetter = new Map<string, GlossaryEntry[]>();
    for (const item of sorted) {
      const letter = getInitialLetter(item.term);
      const list = byLetter.get(letter) ?? [];
      list.push(item);
      byLetter.set(letter, list);
    }
    return Array.from(byLetter.entries()).map(([letter, items]) => ({
      id: `gloss-letter-${letter === '#' ? 'num' : letter}`,
      heading: letter,
      isLetter: true,
      items,
    }));
  }, [filtered, viewMode]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const e of filtered) set.add(getInitialLetter(e.term));
    return Array.from(set).sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  }, [filtered]);

  const hasFilters = query.trim() !== '' || chapter !== 'all' || category !== 'Todas';

  const resetFilters = () => {
    setQuery('');
    setChapter('all');
    setCategory('Todas');
  };

  return (
    <section class="gloss-explorer" aria-labelledby="glossary-index-heading">
      <h2 id="glossary-index-heading" class="sr-only">
        Índice de términos y definiciones
      </h2>

      {/* Única barra superior limpia: buscador + orden (Por tema / A–Z) */}
      <div class="gloss-controls">
        <SearchField
          value={query}
          onInput={setQuery}
          placeholder="Buscar término, símbolo o concepto…"
          ariaLabel="Buscar término, símbolo o concepto"
          matchedCount={filtered.length}
          totalCount={entries.length}
        />

        <div class="gloss-controls__right">
          <span class="xt-toolbar__meta tabular" aria-live="polite">
            {filtered.length} de {entries.length} términos
          </span>
          <SegmentedControl
            variant="segmented"
            mode="single"
            label="Ordenar glosario"
            options={[
              { value: 'topic', label: 'Por tema' },
              { value: 'alpha', label: 'A–Z' },
            ]}
            value={viewMode}
            onChange={(val) => setViewMode(val as ViewMode)}
          />
        </div>
      </div>

      {/* Rejilla editorial asimétrica: raíl fijo izquierdo + léxico respirable */}
      <div class="gloss-layout">
        <aside class="gloss-rail" aria-label="Filtros del glosario">
          <div class="gloss-rail__sticky">
            <div class="gloss-rail__block">
              <span class="gloss-rail__label">Capítulo</span>
              <div class="gloss-chapter-strip" role="group" aria-label="Filtrar por capítulo">
                {GLOSSARY_CHAPTER_FILTERS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={chapter === opt.value ? 'true' : 'false'}
                    class={`gloss-chapter-btn tabular${chapter === opt.value ? ' is-active' : ''}`}
                    onClick={() => setChapter(opt.value)}
                  >
                    {opt.value === 'all' ? 'Todos' : opt.value}
                  </button>
                ))}
              </div>
            </div>

            <div class="gloss-rail__block">
              <span class="gloss-rail__label">Temas</span>
              <nav class="gloss-topic-nav" aria-label="Filtrar por tema">
                <button
                  type="button"
                  aria-current={category === 'Todas' ? 'true' : undefined}
                  class={`gloss-topic-btn${category === 'Todas' ? ' is-active' : ''}`}
                  onClick={() => setCategory('Todas')}
                >
                  <span>Todos los temas</span>
                  <span class="gloss-topic-btn__n tabular">{baseMatches.length}</span>
                </button>
                {GLOSSARY_CATEGORIES.map((cat) => {
                  const n = categoryCounts.get(cat) ?? 0;
                  const isActive = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-current={isActive ? 'true' : undefined}
                      disabled={n === 0 && !isActive}
                      class={`gloss-topic-btn${isActive ? ' is-active' : ''}`}
                      onClick={() => setCategory(cat)}
                    >
                      <span>{cat}</span>
                      <span class="gloss-topic-btn__n tabular">{n}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {viewMode === 'alpha' && availableLetters.length > 0 && (
              <div class="gloss-rail__block">
                <span class="gloss-rail__label">Salto A–Z</span>
                <div class="gloss-alpha-grid tabular">
                  {availableLetters.map((letter) => (
                    <a
                      key={letter}
                      href={`#gloss-letter-${letter === '#' ? 'num' : letter}`}
                      class="gloss-alpha-link"
                    >
                      {letter}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        <div class="gloss-ledger">
          {filtered.length === 0 ? (
            <div class="xt-table-empty">
              <p>No se encontraron términos con esos criterios.</p>
              {hasFilters && (
                <button type="button" class="ref-reset-btn" onClick={resetFilters}>
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            groups.map((group) => (
              <section
                class="gloss-group"
                id={group.id}
                key={group.id}
                aria-labelledby={`${group.id}-h`}
              >
                <header class="gloss-group__head">
                  <h3
                    id={`${group.id}-h`}
                    class={`gloss-group__title${group.isLetter ? ' gloss-group__title--letter' : ''}`}
                  >
                    {group.heading}
                  </h3>
                  <span class="gloss-group__count tabular">
                    {group.items.length} {group.items.length === 1 ? 'término' : 'términos'}
                  </span>
                </header>

                <dl class="gloss-list">
                  {group.items.map((entry) => (
                    <div class="gloss-entry" key={entry.id}>
                      <dt class="gloss-entry__term-col">
                        <span class="gloss-entry__term">
                          <Highlighted text={entry.term} query={query} />
                        </span>
                        <div class="gloss-entry__meta">
                          <a href={entry.sheetHref} class="source-link tabular">
                            Ficha {entry.sheetOrder} →
                          </a>
                          {viewMode === 'alpha' && (
                            <>
                              <span class="text-subtle" aria-hidden="true">·</span>
                              <span class="text-muted">{entry.category}</span>
                            </>
                          )}
                        </div>
                      </dt>
                      <dd class="gloss-entry__def">
                        <Highlighted text={entry.definition} query={query} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

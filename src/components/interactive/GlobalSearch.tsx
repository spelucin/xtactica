import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  Database,
  ExternalLink,
  FileText,
  Film,
  Play,
  Search,
  UserRound,
  X,
} from 'lucide-preact';
import { EntityMark } from './EntityMark';
import { PlayerPortrait } from './PlayerPortrait';
import {
  SEARCH_KIND_LABELS,
  SEARCH_KIND_ORDER,
  highlightMatch,
  scoreSearchItem,
  type SearchIndexItem,
  type SearchIndexPayload,
  type SearchItemKind,
} from '../../lib/search';

type ScopeFilter = 'all' | 'sheet' | 'role' | 'glossary' | 'match' | 'dataset';

const SCOPE_OPTIONS: Array<{ value: ScopeFilter; label: string }> = [
  { value: 'all', label: 'Todo' },
  { value: 'sheet', label: 'Fichas' },
  { value: 'role', label: 'Roles' },
  { value: 'glossary', label: 'Glosario' },
  { value: 'match', label: 'Partidos' },
  { value: 'dataset', label: 'Datasets' },
];

const FEATURED_QUICK_IDS = [
  'sheet:01-field-geometry-and-zones/04-18-zonas-y-zona-14',
  'sheet:01-field-geometry-and-zones/06-maup-y-expected-threat',
  'sheet:02-formaciones/03-emparejamientos-y-cambios',
  'sheet:03-roles/03-dosier-global-de-roles',
  'match:arg-fra-2022',
  'role:w-rw-playmaker',
  'page:glosario',
  'page:videoteca',
];

const RECENT_STORAGE_KEY = 'xtactica_spotlight_recent';

let cachedItems: SearchIndexItem[] | null = null;
let inflightPromise: Promise<SearchIndexItem[]> | null = null;

async function loadSearchIndex(forceRetry = false): Promise<SearchIndexItem[]> {
  if (cachedItems && !forceRetry) return cachedItems;
  if (forceRetry) {
    cachedItems = null;
    inflightPromise = null;
  }
  if (!inflightPromise) {
    inflightPromise = fetch('/search-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SearchIndexPayload>;
      })
      .then((payload) => {
        cachedItems = Array.isArray(payload.items) ? payload.items : [];
        return cachedItems;
      })
      .catch((err) => {
        inflightPromise = null;
        throw err;
      });
  }
  return inflightPromise;
}

function readRecentQueries(): string[] {
  try {
    const raw = sessionStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string').slice(0, 4) : [];
  } catch {
    return [];
  }
}

function saveRecentQuery(q: string): string[] {
  const trimmed = q.trim();
  if (trimmed.length < 2) return readRecentQueries();
  const prev = readRecentQueries().filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
  const next = [trimmed, ...prev].slice(0, 4);
  try {
    sessionStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sessionStorage unavailable
  }
  return next;
}

function KindIcon({ kind, size = 14 }: { kind: SearchItemKind; size?: number }) {
  switch (kind) {
    case 'sheet':
      return <FileText size={size} strokeWidth={1.75} aria-hidden="true" />;
    case 'role':
      return <UserRound size={size} strokeWidth={1.75} aria-hidden="true" />;
    case 'glossary':
      return <BookOpen size={size} strokeWidth={1.75} aria-hidden="true" />;
    case 'match':
      return <Film size={size} strokeWidth={1.75} aria-hidden="true" />;
    case 'dataset':
      return <Database size={size} strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Compass size={size} strokeWidth={1.75} aria-hidden="true" />;
  }
}

function HighlightedText({ text, query }: { text: string; query: string }) {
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

declare global {
  interface Window {
    __xtSpotReady?: boolean;
    __xtPendingSpotlight?: { query?: string } | null;
  }
}

/**
 * Búsqueda general estilo Apple Spotlight (⌘K / Ctrl+K / /):
 * - Montada con `client:load` sobre contenedor estable `.xt-spot-host`.
 * - Precarga el índice estático `/search-index.json` en segundo plano y cachea en memoria.
 * - Panel dividido: resultados agrupados a la izquierda + vista previa instantánea a la derecha.
 */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SearchIndexItem[]>(cachedItems ?? []);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);

  const openRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const pointerMovedRef = useRef(true);

  const ensureLoaded = useCallback((forceRetry = false) => {
    if (cachedItems && !forceRetry) {
      setItems(cachedItems);
      setLoadError(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    loadSearchIndex(forceRetry)
      .then((loaded) => {
        setItems(loaded);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        setLoadError(true);
      });
  }, []);

  const closeSpotlight = useCallback(() => {
    openRef.current = false;
    setOpen(false);
    const trigger = lastTriggerRef.current;
    if (trigger && document.contains(trigger)) {
      window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    }
  }, []);

  const openSpotlight = useCallback(
    (initialQuery = '') => {
      lastTriggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      ensureLoaded();
      setRecentQueries(readRecentQueries());
      setScope('all');
      setQuery(initialQuery);
      setActiveIndex(0);
      openRef.current = true;
      setOpen(true);
    },
    [ensureLoaded]
  );

    // Detect OS keycap, pre-warm index, drain early clicks & bind global shortcuts
  useEffect(() => {
    window.__xtSpotReady = true;
    const isApple = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
    document.querySelectorAll('[data-spotlight-kbd]').forEach((el) => {
      el.textContent = isApple ? '⌘K' : 'Ctrl K';
    });

    // Precarga discreta del índice (~20 KB) para apertura instantánea
    const prewarmTimer = window.setTimeout(() => {
      loadSearchIndex()
        .then((loaded) => setItems(loaded))
        .catch(() => {
          // Se reintentará al abrir manualmente
        });
    }, 250);

    // Atender clic o ⌘K ocurrido antes de completar la hidratación
    if (window.__xtPendingSpotlight) {
      const pendingQuery = window.__xtPendingSpotlight.query ?? '';
      window.__xtPendingSpotlight = null;
      openSpotlight(pendingQuery);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (openRef.current) {
          closeSpotlight();
        } else {
          openSpotlight('');
        }
        return;
      }

      if (e.key === 'Escape' && openRef.current) {
        e.preventDefault();
        closeSpotlight();
        return;
      }

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !openRef.current) {
        const target = e.target as HTMLElement | null;
        const isEditable =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);
        if (!isEditable) {
          e.preventDefault();
          openSpotlight('');
        }
      }
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest('[data-spotlight-open]')) {
        e.preventDefault();
        openSpotlight('');
      }
    };

    const onCustomOpen = (e: Event) => {
      const ce = e as CustomEvent<{ query?: string }>;
      openSpotlight(ce.detail?.query ?? '');
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick);
    window.addEventListener('xt:open-spotlight', onCustomOpen);

    return () => {
      window.__xtSpotReady = false;
      window.clearTimeout(prewarmTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick);
      window.removeEventListener('xt:open-spotlight', onCustomOpen);
    };
  }, [openSpotlight, closeSpotlight]);

  // Body scroll lock & autofocus input when modal opens
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
      if (query) inputRef.current?.select();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Compute scored results for all scopes
  const scoredAll = useMemo(() => {
    const q = query.trim();
    if (!q) return [] as Array<{ item: SearchIndexItem; score: number }>;
    return items
      .map((item) => ({ item, score: scoreSearchItem(item, q) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [items, query]);

  const scopeCounts = useMemo(() => {
    const counts: Record<ScopeFilter, number> = {
      all: scoredAll.length,
      sheet: 0,
      role: 0,
      glossary: 0,
      match: 0,
      dataset: 0,
    };
    for (const { item } of scoredAll) {
      if (item.kind in counts) {
        counts[item.kind as Exclude<ScopeFilter, 'all'>] += 1;
      }
    }
    return counts;
  }, [scoredAll]);

  // Visible flat list + visual grouping
  const { flatResults, groupedResults } = useMemo(() => {
    const q = query.trim();
    if (!q) {
      const byId = new Map(items.map((it) => [it.id, it]));
      const quick = FEATURED_QUICK_IDS.map((id) => byId.get(id)).filter(
        (it): it is SearchIndexItem => Boolean(it)
      );
      const filteredQuick =
        scope === 'all' ? quick : items.filter((it) => it.kind === scope).slice(0, 12);
      return {
        flatResults: filteredQuick,
        groupedResults:
          filteredQuick.length > 0
            ? [
                {
                  kind: (scope === 'all' ? 'quick' : scope) as SearchItemKind | 'quick',
                  label:
                    scope === 'all'
                      ? 'Accesos rápidos'
                      : SEARCH_KIND_LABELS[scope as SearchItemKind],
                  entries: filteredQuick,
                },
              ]
            : [],
      };
    }

    const scoped =
      scope === 'all'
        ? scoredAll.slice(0, 24)
        : scoredAll.filter((s) => s.item.kind === scope).slice(0, 24);

    const groups: Array<{
      kind: SearchItemKind | 'quick';
      label: string;
      entries: SearchIndexItem[];
    }> = [];

    for (const kind of SEARCH_KIND_ORDER) {
      const entries = scoped.filter((s) => s.item.kind === kind).map((s) => s.item);
      if (entries.length > 0) {
        groups.push({ kind, label: SEARCH_KIND_LABELS[kind], entries });
      }
    }

    const flat = groups.flatMap((g) => g.entries);
    return { flatResults: flat, groupedResults: groups };
  }, [items, query, scope, scoredAll]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  // Keep active row visible when navigating with keyboard
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-spot-idx="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const activeItem = flatResults[activeIndex] ?? flatResults[0] ?? null;

  const navigateToItem = (item: SearchIndexItem) => {
    if (query.trim().length >= 2) {
      setRecentQueries(saveRecentQuery(query));
    }
    openRef.current = false;
    setOpen(false);
    if (item.kind === 'dataset') {
      window.open(item.href, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(item.href);
    }
  };

  const handleDialogKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSpotlight();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      pointerMovedRef.current = false;
      if (flatResults.length > 0) {
        setActiveIndex((idx) => (idx + 1) % flatResults.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      pointerMovedRef.current = false;
      if (flatResults.length > 0) {
        setActiveIndex((idx) => (idx - 1 + flatResults.length) % flatResults.length);
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const idx = SCOPE_OPTIONS.findIndex((o) => o.value === scope);
      const nextIdx = e.shiftKey
        ? (idx - 1 + SCOPE_OPTIONS.length) % SCOPE_OPTIONS.length
        : (idx + 1) % SCOPE_OPTIONS.length;
      setScope(SCOPE_OPTIONS[nextIdx].value);
      inputRef.current?.focus({ preventScroll: true });
      return;
    }

    if (e.key === 'Enter' && activeItem) {
      e.preventDefault();
      navigateToItem(activeItem);
    }
  };

  let runningIdx = 0;

  return (
    <div class="xt-spot-host">
      {open && (
        <div
          class="xt-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSpotlight();
          }}
        >
          <div
            class="xt-spot"
            role="dialog"
            aria-modal="true"
            aria-label="Búsqueda global de xTactica"
            onKeyDown={handleDialogKeyDown}
            onPointerMove={() => {
              pointerMovedRef.current = true;
            }}
          >
            {/* Cabecera hero de búsqueda estilo Spotlight */}
            <div class="xt-spot__bar">
              <Search class="xt-spot__icon" size={18} strokeWidth={1.8} aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                class="xt-spot__input"
                role="combobox"
                aria-expanded="true"
                aria-controls="xt-spot-results"
                aria-activedescendant={activeItem ? `xt-spot-opt-${activeIndex}` : undefined}
                aria-label="Buscar fichas, métricas, roles, futbolistas, partidos o datasets"
                placeholder="Buscar fichas, métricas, roles, jugadores o partidos…"
                autocomplete="off"
                spellcheck={false}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
              {query.length > 0 && (
                <button
                  type="button"
                  class="xt-spot__clear"
                  aria-label="Limpiar búsqueda"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <X size={15} strokeWidth={1.8} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                class="xt-spot__esc"
                aria-label="Cerrar búsqueda"
                onClick={closeSpotlight}
              >
                Esc
              </button>
            </div>

            {/* Franja de alcance rápido */}
            <div class="xt-spot__scopes" role="tablist" aria-label="Filtrar alcance de búsqueda">
              {SCOPE_OPTIONS.map((opt) => {
                const isSelected = scope === opt.value;
                const count = query.trim() ? scopeCounts[opt.value] : null;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={isSelected ? 'true' : 'false'}
                    class={`xt-spot__scope${isSelected ? ' is-active' : ''}`}
                    onClick={() => {
                      setScope(opt.value);
                      inputRef.current?.focus({ preventScroll: true });
                    }}
                  >
                    <span>{opt.label}</span>
                    {count !== null && <span class="xt-spot__scope-n tabular">{count}</span>}
                  </button>
                );
              })}
            </div>

            {/* Búsquedas recientes de sesión (solo cuando el input está vacío) */}
            {query.trim() === '' && recentQueries.length > 0 && (
              <div class="xt-spot__recent">
                <span class="xt-spot__recent-lbl">
                  <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
                  <span>Recientes</span>
                </span>
                <div class="xt-spot__recent-list">
                  {recentQueries.map((rq) => (
                    <button
                      key={rq}
                      type="button"
                      class="xt-spot__recent-btn"
                      onClick={() => {
                        setQuery(rq);
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      {rq}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  class="xt-spot__recent-clear"
                  onClick={() => {
                    try {
                      sessionStorage.removeItem(RECENT_STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                    setRecentQueries([]);
                  }}
                >
                  Limpiar
                </button>
              </div>
            )}

            {/* Cuerpo dividido: lista agrupada (izquierda) + vista previa Spotlight (derecha) */}
            <div class="xt-spot__body">
              <div
                ref={listRef}
                id="xt-spot-results"
                class="xt-spot__list"
                role="listbox"
                aria-label="Resultados de búsqueda"
              >
                {loadError ? (
                  <div class="xt-spot__empty">
                    <p>No se pudo cargar el índice de búsqueda.</p>
                    <button
                      type="button"
                      class="xt-spot__recent-btn"
                      onClick={() => ensureLoaded(true)}
                    >
                      Reintentar
                    </button>
                  </div>
                ) : loading && items.length === 0 ? (
                  <div class="xt-spot__empty">Cargando índice de xTactica…</div>
                ) : flatResults.length === 0 ? (
                  <div class="xt-spot__empty">
                    <p>No hay resultados para «{query.trim()}».</p>
                    <p class="text-sm text-muted">
                      Prueba con <code>Zona 14</code>, <code>xT</code>, <code>Messi</code>,{' '}
                      <code>Hakimi</code>, <code>3869685</code> o <code>Tactical Shift</code>.
                    </p>
                  </div>
                ) : (
                  groupedResults.map((group) => (
                    <div class="xt-spot__group" key={group.kind}>
                      <div class="xt-spot__group-head">{group.label}</div>
                      {group.entries.map((item) => {
                        const idx = runningIdx;
                        runningIdx += 1;
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            id={`xt-spot-opt-${idx}`}
                            type="button"
                            role="option"
                            aria-selected={isActive ? 'true' : 'false'}
                            data-spot-idx={idx}
                            class={`xt-spot__item${isActive ? ' is-active' : ''}`}
                            onMouseMove={() => {
                              if (pointerMovedRef.current && activeIndex !== idx) {
                                setActiveIndex(idx);
                              }
                            }}
                            onClick={() => navigateToItem(item)}
                          >
                            <span class="xt-spot__item-lead">
                              {item.roleId ? (
                                <PlayerPortrait
                                  roleId={item.roleId}
                                  name={item.title}
                                  size="xs"
                                  tone={isActive ? 'green' : 'neutral'}
                                />
                              ) : (
                                <span class="xt-spot__item-icon">
                                  <KindIcon kind={item.kind} size={14} />
                                </span>
                              )}
                            </span>

                            <span class="xt-spot__item-text">
                              <span class="xt-spot__item-title">
                                <HighlightedText text={item.title} query={query} />
                              </span>
                              <span class="xt-spot__item-sub">
                                <HighlightedText text={item.subtitle} query={query} />
                              </span>
                            </span>

                            {item.badge && (
                              <span class="xt-spot__item-badge tabular">{item.badge}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              {/* Inspector lateral Spotlight (escritorio >= 820px) */}
              <aside class="xt-spot__preview" aria-label="Vista previa del resultado seleccionado">
                {activeItem ? (
                  <div class="xt-spot__preview-inner">
                    <div class="xt-spot__preview-kicker">
                      <KindIcon kind={activeItem.kind} size={13} />
                      <span>{SEARCH_KIND_LABELS[activeItem.kind]}</span>
                      {activeItem.badge && (
                        <span class="xt-spot__preview-badge tabular">{activeItem.badge}</span>
                      )}
                    </div>

                    <div class="xt-spot__preview-head">
                      {activeItem.roleId && (
                        <PlayerPortrait
                          roleId={activeItem.roleId}
                          name={activeItem.title}
                          size="md"
                          tone="green"
                        />
                      )}
                      <div class="xt-spot__preview-titles">
                        <h3 class="xt-spot__preview-title">{activeItem.title}</h3>
                        <p class="xt-spot__preview-sub">
                          {activeItem.entity && <EntityMark id={activeItem.entity} />}
                          {activeItem.entities && activeItem.entities.length > 0 && (
                            <span class="xt-entity">
                              {activeItem.entities.slice(0, 2).map((eid) => (
                                <EntityMark key={eid} id={eid} />
                              ))}
                            </span>
                          )}
                          <span>{activeItem.subtitle}</span>
                        </p>
                      </div>
                    </div>

                    <p class="xt-spot__preview-desc">{activeItem.description}</p>

                    {activeItem.trap && (
                      <div class="xt-spot__preview-trap">
                        <span class="xt-spot__preview-trap-k">
                          <AlertTriangle size={13} strokeWidth={1.75} aria-hidden="true" />
                          <span>Trampa principal</span>
                        </span>
                        <p>{activeItem.trap}</p>
                      </div>
                    )}

                    {activeItem.tags && activeItem.tags.length > 0 && (
                      <div class="xt-spot__preview-tags tabular">
                        {activeItem.tags.slice(0, 4).map((tag) => (
                          <span key={tag} class="xt-spot__preview-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div class="xt-spot__preview-actions">
                      <button
                        type="button"
                        class="xt-spot__action-primary"
                        onClick={() => navigateToItem(activeItem)}
                      >
                        <span>
                          {activeItem.kind === 'role'
                            ? 'Abrir perfil en Dosier (3.3)'
                            : activeItem.kind === 'dataset'
                              ? 'Abrir JSON público'
                              : activeItem.kind === 'match'
                                ? 'Ver en Videoteca'
                                : activeItem.kind === 'glossary'
                                  ? 'Ver en Glosario'
                                  : 'Abrir página'}
                        </span>
                        {activeItem.kind === 'dataset' ? (
                          <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>

                      {activeItem.sheetRef && activeItem.kind !== 'role' && (
                        <a
                          href={activeItem.sheetRef.href}
                          class="xt-spot__action-link tabular"
                          onClick={closeSpotlight}
                        >
                          Ir a Ficha {activeItem.sheetRef.order} →
                        </a>
                      )}

                      {activeItem.videoUrl && (
                        <a
                          href={activeItem.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="xt-spot__action-link"
                        >
                          <Play size={12} strokeWidth={1.8} aria-hidden="true" />
                          <span>{activeItem.videoLabel ?? 'Ver vídeo oficial'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div class="xt-spot__preview-empty">
                    Escribe cualquier métrica, jugador, formación o <code>match_id</code> para
                    previsualizar aquí su ficha y saltar con <code>Enter</code>.
                  </div>
                )}
              </aside>
            </div>

            {/* Pie de atajos de teclado */}
            <footer class="xt-spot__footer tabular">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> navegar
              </span>
              <span>
                <kbd>↵</kbd> abrir
              </span>
              <span>
                <kbd>Tab</kbd> cambiar sección
              </span>
              <span>
                <kbd>Esc</kbd> cerrar
              </span>
              <span class="xt-spot__footer-count">
                {query.trim()
                  ? `${scoredAll.length} ${scoredAll.length === 1 ? 'resultado' : 'resultados'}`
                  : `${items.length} entradas indexadas`}
              </span>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

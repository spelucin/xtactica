import { Fragment } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ExternalLink, Play } from 'lucide-preact';
import { SegmentedControl } from './SegmentedControl';
import { SearchField } from './SearchField';
import { EntityMark } from './EntityMark';
import { CURRICULUM, getChapterHref } from '../../data/curriculum';
import {
  VIDEOTECA_CHAPTER_FILTERS,
  type MatchChapterCode,
  type VideotecaMatch,
} from '../../data/matches';
import {
  highlightMatch,
  matchesAllTokensPreNormalized,
  normalizeSearchText,
  tokenizeQuery,
} from '../../lib/search';

export interface VideotecaExplorerProps {
  matches: VideotecaMatch[];
}

const CHAPTER_ORDER: MatchChapterCode[] = ['01', '02', '04'];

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
 * Índice editorial suizo en dos columnas para `/videoteca`:
 * - Sin tabla tipo hoja de cálculo ni scroll horizontal en móvil.
 * - Barra superior única con buscador local (?q=) y filtro por capítulo (?cap=).
 * - Partidos agrupados por capítulo con identidad a la izquierda y lectura táctica + enlaces claros a la derecha.
 */
export function VideotecaExplorer({ matches }: VideotecaExplorerProps) {
  const [query, setQuery] = useState('');
  const [chapter, setChapter] = useState<'all' | MatchChapterCode>('all');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get('q');
    const initialCap = params.get('cap');
    if (initialQ) setQuery(initialQ);
    if (initialCap === '01' || initialCap === '02' || initialCap === '04') {
      setChapter(initialCap);
    }
  }, []);

  const indexed = useMemo(
    () =>
      matches.map((m) => ({
        match: m,
        haystack: normalizeSearchText(
          [
            m.homeTeam,
            m.awayTeam,
            m.competition,
            m.date,
            m.matchId,
            m.provider,
            m.whatToWatch,
            `cap ${m.chapterCode}`,
            ...m.sheets.map((s) => `ficha ${s.order}`),
          ].join(' ')
        ),
      })),
    [matches]
  );

  const filtered = useMemo(() => {
    const tokens = tokenizeQuery(query);
    return indexed
      .filter(({ match, haystack }) => {
        if (chapter !== 'all' && match.chapterCode !== chapter) return false;
        return matchesAllTokensPreNormalized(haystack, tokens);
      })
      .map(({ match }) => match);
  }, [indexed, query, chapter]);

  const groups = useMemo(() => {
    return CHAPTER_ORDER.map((code) => {
      const ch = CURRICULUM.find((c) => c.code === code);
      return {
        code,
        chapterTitle: ch?.title ?? `Capítulo ${code}`,
        chapterHref: ch ? getChapterHref(ch.slug) : '/capitulos',
        items: filtered.filter((m) => m.chapterCode === code),
      };
    }).filter((g) => g.items.length > 0);
  }, [filtered]);

  const hasFilters = query.trim() !== '' || chapter !== 'all';

  const resetFilters = () => {
    setQuery('');
    setChapter('all');
  };

  return (
    <section class="vid-explorer" aria-labelledby="matches-heading">
      <h2 id="matches-heading" class="sr-only">
        Listado de partidos por capítulo
      </h2>

      <div class="vid-controls">
        <SearchField
          value={query}
          onInput={setQuery}
          placeholder="Buscar equipo, torneo, match_id o concepto…"
          ariaLabel="Buscar equipo, torneo, match_id o concepto"
          matchedCount={filtered.length}
          totalCount={matches.length}
        />

        <div class="vid-controls__right">
          <span class="xt-toolbar__meta tabular" aria-live="polite">
            {hasFilters
              ? `${filtered.length} de ${matches.length} partidos`
              : `${matches.length} partidos`}
          </span>

          <SegmentedControl
            variant="segmented"
            mode="single"
            label="Filtrar partidos por capítulo"
            options={VIDEOTECA_CHAPTER_FILTERS}
            value={chapter}
            onChange={(val) => setChapter(val as 'all' | MatchChapterCode)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div class="xt-table-empty">
          <p>No hay partidos que coincidan con ese filtro.</p>
          {hasFilters && (
            <button type="button" class="ref-reset-btn" onClick={resetFilters}>
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div class="vid-groups">
          {groups.map((group) => (
            <section
              class="vid-group"
              id={`cap-${group.code}`}
              key={group.code}
              aria-labelledby={`vid-cap-${group.code}`}
            >
              <header class="vid-group__head">
                <h3 id={`vid-cap-${group.code}`} class="vid-group__title">
                  <span class="vid-group__code tabular">Capítulo {group.code}</span>
                  <span class="vid-group__sep" aria-hidden="true">
                    ·
                  </span>
                  <a href={group.chapterHref} class="vid-group__chapter-link">
                    {group.chapterTitle}
                  </a>
                </h3>
                <span class="vid-group__count tabular">
                  {group.items.length} {group.items.length === 1 ? 'partido' : 'partidos'}
                </span>
              </header>

              <div class="vid-list">
                {group.items.map((m) => (
                  <article class="vid-entry" key={m.id}>
                    <div class="vid-entry__aside">
                      <div class="vid-match-title">
                        <span class="vid-team">
                          {m.homeEntity && <EntityMark id={m.homeEntity} showLabel={false} />}
                          <strong>
                            <Highlighted text={m.homeTeam} query={query} />
                          </strong>
                        </span>
                        {m.awayTeam && (
                          <>
                            <span class="vid-score tabular">{m.score}</span>
                            <span class="vid-team">
                              {m.awayEntity && <EntityMark id={m.awayEntity} showLabel={false} />}
                              <strong>
                                <Highlighted text={m.awayTeam} query={query} />
                              </strong>
                            </span>
                          </>
                        )}
                      </div>

                      <div class="vid-match-meta tabular">
                        <Highlighted text={m.competition} query={query} /> · {m.date}
                        {!m.awayTeam && ` · ${m.score}`}
                      </div>

                      <div class="vid-match-prov tabular">
                        <span>{m.provider}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          ID <Highlighted text={m.matchId} query={query} />
                        </span>
                      </div>
                    </div>

                    <div class="vid-entry__body">
                      <p class="vid-entry__watch">
                        <Highlighted text={m.whatToWatch} query={query} />
                      </p>

                      <div class="vid-entry__actions">
                        <div class="vid-entry__videos">
                          {m.videoLinks.map((v) => (
                            <a
                              key={v.url}
                              href={v.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              class="vid-video-link"
                            >
                              {m.provider === 'Metrica' ? (
                                <ExternalLink size={13} strokeWidth={1.8} aria-hidden="true" />
                              ) : (
                                <Play size={13} strokeWidth={1.8} aria-hidden="true" />
                              )}
                              <span>{v.label}</span>
                            </a>
                          ))}
                        </div>

                        <div class="vid-entry__refs text-sm">
                          <span class="text-subtle">
                            {m.sheets.length === 1 ? 'Ficha' : 'Fichas'}
                          </span>
                          {m.sheets.map((s, idx) => (
                            <Fragment key={s.href}>
                              <a href={s.href} class="vid-ref-link tabular">
                                {s.order}
                              </a>
                              {idx < m.sheets.length - 1 && (
                                <span class="text-subtle" aria-hidden="true">
                                  ·
                                </span>
                              )}
                            </Fragment>
                          ))}
                          <span class="text-subtle" aria-hidden="true">
                            ·
                          </span>
                          <a
                            href={m.dataUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="vid-ref-link tabular"
                          >
                            JSON
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

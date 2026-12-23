import { useEffect, useMemo, useState } from 'preact/hooks';
import { ExternalLink, Play } from 'lucide-preact';
import { SegmentedControl } from './SegmentedControl';
import { SearchField } from './SearchField';
import { EntityMark } from './EntityMark';
import {
  VIDEOTECA_CHAPTER_FILTERS,
  type MatchChapterCode,
  type VideotecaMatch,
} from '../../data/matches';
import {
  matchesAllTokensPreNormalized,
  normalizeSearchText,
  tokenizeQuery,
} from '../../lib/search';

export interface VideotecaExplorerProps {
  matches: VideotecaMatch[];
}

export function VideotecaExplorer({ matches }: VideotecaExplorerProps) {
  const [query, setQuery] = useState('');
  const [chapter, setChapter] = useState<'all' | MatchChapterCode>('all');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get('q');
    if (initialQ) setQuery(initialQ);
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
            m.matchId,
            m.provider,
            m.whatToWatch,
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

  const hasFilters = query.trim() !== '' || chapter !== 'all';

  return (
    <section class="ref-section" aria-labelledby="matches-heading">
      <div class="ref-section__head">
        <h2 id="matches-heading">Partidos citados en los casos reales</h2>
        <span class="xt-toolbar__meta tabular" aria-live="polite">
          {filtered.length} de {matches.length} partidos
        </span>
      </div>

      <div class="xt-table-controls">
        <div class="xt-table-controls__top">
          <SearchField
            value={query}
            onInput={setQuery}
            placeholder="Buscar equipo, competición, match_id o concepto…"
            ariaLabel="Buscar equipo, competición, match_id o concepto"
            matchedCount={filtered.length}
            totalCount={matches.length}
          />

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
            <button
              type="button"
              class="ref-reset-btn"
              onClick={() => {
                setQuery('');
                setChapter('all');
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div class="xt-table-scroll">
          <table class="vid-table">
            <thead>
              <tr>
                <th>Partido</th>
                <th>ID</th>
                <th>Qué observar</th>
                <th>Enlaces</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td class="vid-match-cell">
                    <div class="vid-match-title">
                      {m.homeEntity && <EntityMark id={m.homeEntity} showLabel={false} />}
                      <strong>{m.homeTeam}</strong>
                      {m.awayTeam && (
                        <>
                          <span class="vid-score tabular">{m.score}</span>
                          {m.awayEntity && <EntityMark id={m.awayEntity} showLabel={false} />}
                          <strong>{m.awayTeam}</strong>
                        </>
                      )}
                    </div>
                    <div class="vid-match-meta tabular">
                      {m.competition} · {m.date}
                      {!m.awayTeam && ` · ${m.score}`}
                    </div>
                  </td>

                  <td class="vid-id-cell tabular">
                    <code>{m.matchId}</code>
                    <span class="vid-provider">{m.provider}</span>
                  </td>

                  <td class="vid-watch-cell">{m.whatToWatch}</td>

                  <td class="vid-links-cell">
                    <div class="vid-links-group">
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

                    <div class="vid-links-sub">
                      <span class="text-subtle">
                        {m.sheets.length === 1 ? 'Ficha:' : 'Fichas:'}
                      </span>{' '}
                      {m.sheets.length > 3 ? (
                        <a href={m.sheets[0].href} class="source-link tabular">
                          {m.sheets[0].order}–{m.sheets[m.sheets.length - 1].order}
                        </a>
                      ) : (
                        m.sheets.map((s, idx) => (
                          <>
                            <a key={s.href} href={s.href} class="source-link tabular">
                              {s.order}
                            </a>
                            {idx < m.sheets.length - 1 && ' · '}
                          </>
                        ))
                      )}
                      <span class="text-subtle" aria-hidden="true"> · </span>
                      <a
                        href={m.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="source-link"
                      >
                        JSON
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

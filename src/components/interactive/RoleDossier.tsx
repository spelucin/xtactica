import { useEffect, useMemo, useState } from 'preact/hooks';
import { AlertTriangle, CircleQuestionMark, GitCompareArrows, X } from 'lucide-preact';
import { LineGlyph, RoleGlyph } from '../icons/TacticalIcons';
import { DossierGuideModal, type GuideTab } from './DossierGuideModal';
import { EntityMark } from './EntityMark';
import { PhaseLayerToggle } from './PhaseLayerToggle';
import { PlayerPortrait } from './PlayerPortrait';
import { RoleHeatmap } from './RoleHeatmap';
import { RoleRadar } from './RoleRadar';
import { SearchField } from './SearchField';
import { VizFrame } from '../charts/VizFrame';
import { useJsonData } from './useJsonData';
import { withBase } from '../../lib/paths';

import {
  formatRawMetric,
  POS_GROUP_TITLES,
  POS_ORDER,
  type PosGroup,
  type RoleEntry,
  type RolesDossierDataset,
} from './roleTypes';
import {
  matchesAllTokensPreNormalized,
  normalizeSearchText,
  tokenizeQuery,
} from '../../lib/search';

export interface RoleDossierProps {
  dataUrl?: string;
  initialRoleId?: string;
  initialCompareId?: string;
}

/**
 * Interfaz 3 (Ficha 3.3): Directorio Maestro–Detalle editorial con buscador local,
 * deep-link `?role=`, popup guía dedicado (`Cómo leer el dosier`), heatmap térmico
 * normalizado y radar hexagonal con explicación directa de métricas.
 */
export function RoleDossier({
  dataUrl = withBase('/data/cap3-roles/roles_dossier.json'),
  initialRoleId = 'mf-mezzala',
  initialCompareId = '',
}: RoleDossierProps) {
  const { data, error } = useJsonData<RolesDossierDataset>(dataUrl, 'Error cargando dosier.');

  const [roleAId, setRoleAId] = useState<string>(initialRoleId);
  const [roleBId, setRoleBId] = useState<string>(initialCompareId);
  const [phase, setPhase] = useState<'on_ball' | 'off_ball'>('on_ball');
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [dirQuery, setDirQuery] = useState<string>('');
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [guideTab, setGuideTab] = useState<GuideTab>('overview');

  // Deep-link desde búsqueda global Spotlight (?role=<role_id>)
  useEffect(() => {
    if (!data || data.roles.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const requestedRole = params.get('role');
    if (requestedRole && data.roles.some((r) => r.role_id === requestedRole)) {
      setRoleAId(requestedRole);
      setRoleBId('');
    }
  }, [data]);

  const indexedRoles = useMemo(() => {
    if (!data) return [] as Array<{ role: RoleEntry; haystack: string }>;
    return data.roles.map((r) => ({
      role: r,
      haystack: normalizeSearchText(
        `${r.player_name} ${r.role_short} ${r.role_name_es} ${r.pos_group} ${r.pos_label_es} ${r.team} ${r.competition}`
      ),
    }));
  }, [data]);

  const filteredRoles = useMemo(() => {
    const tokens = tokenizeQuery(dirQuery);
    return indexedRoles
      .filter(({ haystack }) => matchesAllTokensPreNormalized(haystack, tokens))
      .map(({ role }) => role);
  }, [indexedRoles, dirQuery]);

  const groupedRoles = useMemo(() => {
    if (!data) return [] as Array<{ pos: PosGroup; items: RoleEntry[] }>;
    return POS_ORDER.map((pos) => ({
      pos,
      items: data.roles.filter((r) => r.pos_group === pos),
    }));
  }, [data]);

  const filteredGroupedRoles = useMemo(() => {
    return POS_ORDER.map((pos) => ({
      pos,
      items: filteredRoles.filter((r) => r.pos_group === pos),
    })).filter((grp) => grp.items.length > 0);
  }, [filteredRoles]);

  if (error) return <div class="xt-table-empty">{error}</div>;
  if (!data || data.roles.length === 0) {
    return <div class="xt-table-empty">Cargando dosier de roles…</div>;
  }

  const roleA = data.roles.find((r) => r.role_id === roleAId) ?? data.roles[0];
  const sameLinePeers = data.roles.filter(
    (r) => r.pos_group === roleA.pos_group && r.role_id !== roleA.role_id
  );
  const roleB = sameLinePeers.find((r) => r.role_id === roleBId) ?? null;

  const openGuide = (nextTab: GuideTab) => {
    setGuideTab(nextTab);
    setGuideOpen(true);
  };

  const handleSelectRole = (nextId: string) => {
    const nextRole = data.roles.find((r) => r.role_id === nextId);
    setRoleAId(nextId);
    if (!nextRole || (roleB && roleB.pos_group !== nextRole.pos_group) || nextId === roleBId) {
      setRoleBId('');
    }
  };

  // Eje más alto de Role A para el resumen rápido de la placa de scouting
  const peakAxisA = [...roleA.radar].sort((x, y) => y.percentile - x.percentile)[0];
  const spatialA =
    phase === 'on_ball' ? roleA.spatial_summary.on_ball : roleA.spatial_summary.off_ball;

  // Las 3 mayores brechas de percentil cuando hay comparación activa
  const topDeltas = roleB
    ? roleA.radar
        .map((axA, idx) => {
          const axB = roleB.radar[idx];
          return {
            label: axA.label_es,
            diff: axA.percentile - axB.percentile,
            a: axA,
            b: axB,
          };
        })
        .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
        .slice(0, 3)
    : [];

  const inlineLayerControls = (
    <PhaseLayerToggle
      phase={phase}
      onPhaseChange={setPhase}
      showGuides={showGuides}
      onToggleGuides={() => setShowGuides((v) => !v)}
      guidesLabel="Z14"
    />
  );

  return (
    <div class="xt-dossier-shell">
      {/* Selector móvil agrupado (oculta el raíl lateral bajo 1024px) */}
      <div class="xt-directory-mobile">
        <div class="xt-directory-mobile__bar">
          <label class="xt-directory-mobile__label">
            <span>Perfil ({data.roles.length} roles)</span>
            <select
              class="xt-select"
              value={roleA.role_id}
              onChange={(e) => handleSelectRole((e.target as HTMLSelectElement).value)}
            >
              {groupedRoles.map((grp) => (
                <optgroup key={grp.pos} label={POS_GROUP_TITLES[grp.pos]}>
                  {grp.items.map((item) => (
                    <option key={item.role_id} value={item.role_id}>
                      {item.player_name} — {item.role_short}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button
            type="button"
            class="xt-guide-trigger"
            onClick={() => openGuide('overview')}
          >
            <CircleQuestionMark size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Guía</span>
          </button>
        </div>
      </div>

      <div class="xt-dossier-layout">
        {/* Raíl maestro izquierdo con buscador compacto y miniaturas reales */}
        <nav
          class="xt-directory"
          aria-label={`Directorio de los ${data.roles.length} roles tácticos`}
        >
          <div class="xt-directory__sticky">
            <div class="xt-directory__search">
              <SearchField
                size="sm"
                value={dirQuery}
                onInput={setDirQuery}
                placeholder="Filtrar jugador, rol o equipo…"
                ariaLabel="Filtrar perfiles del dosier por jugador, rol o equipo"
                matchedCount={filteredRoles.length}
                totalCount={data.roles.length}
              />
            </div>

            <div class="xt-directory__meta-note tabular">
              <span>{data.roles.length} perfiles · base pares ≥ 270&apos;</span>
              <button
                type="button"
                class="xt-guide-trigger xt-guide-trigger--compact"
                onClick={() => openGuide('overview')}
                aria-label="Abrir guía sobre cómo leer el dosier, el valor n y los iconos"
              >
                <CircleQuestionMark size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>Guía</span>
              </button>
            </div>

            {filteredGroupedRoles.length === 0 ? (
              <div class="xt-directory__empty">
                Sin perfiles para «{dirQuery.trim()}».
              </div>
            ) : (
              filteredGroupedRoles.map((grp) => {
                const peerCount = data.peer_group_meta.counts_by_position[grp.pos];
                return (
                  <div class="xt-directory__group" key={grp.pos}>
                    <div class="xt-directory__heading">
                      <span class="xt-inline-tag">
                        <LineGlyph pos={grp.pos} size={13} />
                        <span>{grp.pos}</span>
                      </span>
                      <abbr
                        class="xt-abbr tabular"
                        title={`Grupo de pares: ${peerCount} futbolistas reales en ${POS_GROUP_TITLES[grp.pos]} con ≥ 270 min usados para calcular percentiles`}
                      >
                        {peerCount} pares
                      </abbr>
                    </div>
                    {grp.items.map((item) => {
                      const isA = item.role_id === roleA.role_id;
                      const isB = roleB?.role_id === item.role_id;
                      return (
                        <button
                          key={item.role_id}
                          type="button"
                          class={`xt-directory__item${isA ? ' is-active' : ''}${isB ? ' is-compare' : ''}`}
                          aria-current={isA ? 'true' : undefined}
                          onClick={() => handleSelectRole(item.role_id)}
                        >
                          <PlayerPortrait
                            roleId={item.role_id}
                            name={item.player_name}
                            posGroup={item.pos_group}
                            size="xs"
                            tone={isA ? 'green' : isB ? 'sky' : 'neutral'}
                          />
                          <span class="xt-directory__text">
                            <span class="xt-directory__name">{item.player_name}</span>
                            <span class="xt-directory__role">{item.role_short}</span>
                          </span>
                          <span class="xt-directory__flag">
                            <EntityMark id={item.entity} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </nav>

        {/* Lienzo detalle derecho: placa de scouting con retrato + visuales de igual altura */}
        <div class="xt-dossier-main" aria-live="polite">
          {roleB ? (
            /* Cabecera dividida VS en modo comparación con ambos retratos */
            <header class="xt-scouting-vs">
              <div class="xt-scouting-vs__side xt-scouting-vs__side--green">
                <PlayerPortrait
                  roleId={roleA.role_id}
                  name={roleA.player_name}
                  posGroup={roleA.pos_group}
                  size="md"
                  tone="green"
                />
                <div class="xt-scouting-vs__meta">
                  <span class="xt-scouting-plate__kicker">
                    <RoleGlyph roleId={roleA.role_id} size={14} />
                    <span>
                      {roleA.pos_group} · {roleA.role_short}
                    </span>
                  </span>
                  <h3 class="xt-scouting-vs__name">{roleA.player_name}</h3>
                  <p class="xt-scouting-vs__sub tabular">
                    <EntityMark id={roleA.entity} />
                    <span>
                      {roleA.team} · {roleA.competition} · {Math.round(roleA.minutes_played)}&apos;
                    </span>
                  </p>
                </div>
              </div>

              <div class="xt-scouting-vs__side xt-scouting-vs__side--sky">
                <PlayerPortrait
                  roleId={roleB.role_id}
                  name={roleB.player_name}
                  posGroup={roleB.pos_group}
                  size="md"
                  tone="sky"
                />
                <div class="xt-scouting-vs__meta">
                  <div class="xt-scouting-vs__controls">
                    <span class="xt-scouting-plate__kicker xt-text-sky">
                      <RoleGlyph roleId={roleB.role_id} size={14} />
                      <span>
                        {roleB.pos_group} · {roleB.role_short}
                      </span>
                    </span>
                    <button
                      type="button"
                      class="xt-layer-link xt-inline-tag"
                      onClick={() => setRoleBId('')}
                      aria-label="Cerrar comparación y volver a vista individual"
                    >
                      <span>Solo {roleA.player_name.split(' ').slice(-1)[0]}</span>
                      <X size={13} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </div>
                  <label class="xt-inline-select">
                    <span class="sr-only">Cambiar segundo perfil a comparar</span>
                    <select
                      class="xt-select xt-select--sky"
                      value={roleB.role_id}
                      onChange={(e) => setRoleBId((e.target as HTMLSelectElement).value)}
                    >
                      {sameLinePeers.map((p) => (
                        <option key={p.role_id} value={p.role_id}>
                          {p.player_name} ({p.role_short})
                        </option>
                      ))}
                    </select>
                  </label>
                  <p class="xt-scouting-vs__sub tabular">
                    <EntityMark id={roleB.entity} />
                    <span>
                      {roleB.team} · {roleB.competition} · {Math.round(roleB.minutes_played)}&apos;
                    </span>
                  </p>
                </div>
              </div>
            </header>
          ) : (
            /* Placa editorial de scouting en vista individual */
            <header class="xt-scouting-plate">
              <div class="xt-scouting-plate__top">
                <PlayerPortrait
                  roleId={roleA.role_id}
                  name={roleA.player_name}
                  posGroup={roleA.pos_group}
                  size="lg"
                  tone="green"
                />

                <div class="xt-scouting-plate__body">
                  <div class="xt-scouting-plate__head">
                    <div class="xt-scouting-plate__id">
                      <span class="xt-scouting-plate__kicker">
                        <RoleGlyph roleId={roleA.role_id} size={15} />
                        <span>
                          {roleA.pos_group} · {roleA.role_name_es}
                        </span>
                      </span>
                      <div class="xt-scouting-plate__name-row">
                        <h3 class="xt-scouting-plate__name">{roleA.player_name}</h3>
                        <EntityMark id={roleA.entity} size="md" />
                      </div>
                      <p class="xt-scouting-plate__club">
                        {roleA.team} · {roleA.competition}
                      </p>
                    </div>

                    <div class="xt-scouting-plate__actions">
                      <button
                        type="button"
                        class="xt-guide-trigger"
                        onClick={() => openGuide('overview')}
                      >
                        <CircleQuestionMark size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Cómo leer el dosier</span>
                      </button>

                      <label class="xt-inline-select">
                        <span class="xt-inline-tag text-sm text-muted">
                          <GitCompareArrows size={14} strokeWidth={1.5} aria-hidden="true" />
                          <span>Comparar:</span>
                        </span>
                        <select
                          class="xt-select"
                          value=""
                          onChange={(e) => setRoleBId((e.target as HTMLSelectElement).value)}
                        >
                          <option value="">Elegir par de {roleA.pos_group}…</option>
                          {sameLinePeers.map((p) => (
                            <option key={p.role_id} value={p.role_id}>
                              vs. {p.player_name} ({p.role_short})
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tira de 4 indicadores al ras del borde inferior */}
              <div class="xt-plate-stats tabular">
                <div class="xt-plate-stat">
                  <span class="xt-plate-stat__k">
                    <abbr
                      class="xt-abbr"
                      title="Partidos jugados (PJ) y minutos reales válidos en la posición nominal"
                    >
                      Muestra (PJ · min)
                    </abbr>
                  </span>
                  <span class="xt-plate-stat__v">
                    {roleA.matches_count} PJ · {Math.round(roleA.minutes_played)}&apos;
                  </span>
                </div>
                <div class="xt-plate-stat">
                  <span class="xt-plate-stat__k">
                    Mediana ({phase === 'on_ball' ? 'con balón' : 'sin balón'})
                  </span>
                  <span class="xt-plate-stat__v">
                    ({spatialA.median_x.toFixed(1)}, {spatialA.median_y.toFixed(1)})
                  </span>
                </div>
                <div class="xt-plate-stat">
                  <span class="xt-plate-stat__k">
                    <abbr
                      class="xt-abbr"
                      title="Percentil más alto entre los 6 ejes del radar frente a su grupo de pares"
                    >
                      Eje pico (P)
                    </abbr>
                  </span>
                  <span class="xt-plate-stat__v xt-plate-stat__v--green">
                    P{peakAxisA.percentile} · {peakAxisA.label_es}
                  </span>
                </div>
                <div class="xt-plate-stat">
                  <span class="xt-plate-stat__k">
                    <abbr
                      class="xt-abbr"
                      title={`Tamaño real del grupo de pares: ${roleA.peer_group_n} jugadores en ${roleA.pos_group} con ≥ 270' en 424 partidos`}
                    >
                      Base de pares ({roleA.pos_group})
                    </abbr>
                  </span>
                  <span class="xt-plate-stat__v">
                    {roleA.peer_group_n} jugadores (≥ 270&apos;)
                  </span>
                </div>
              </div>
            </header>
          )}

          {/* Escenario visual: igual altura garantizada en vista individual y en comparación */}
          {roleB ? (
            <div class="xt-dossier-compare">
              <div class="xt-dossier-compare__bar">
                <span class="text-sm text-muted tabular">
                  Misma línea ({roleA.pos_group} · base de {roleA.peer_group_n} pares ≥ 270&apos;) ·
                  misma escala térmica
                </span>
                <div class="xt-dossier-compare__controls">
                  <button
                    type="button"
                    class="xt-guide-trigger xt-guide-trigger--compact"
                    onClick={() => openGuide('overview')}
                  >
                    <CircleQuestionMark size={13} strokeWidth={1.8} aria-hidden="true" />
                    <span>Guía</span>
                  </button>
                  {inlineLayerControls}
                </div>
              </div>

              <div class="xt-dossier-compare__pitches">
                <RoleHeatmap
                  role={roleA}
                  phase={phase}
                  tone="green"
                  showGuides={showGuides}
                  compact
                />
                <RoleHeatmap
                  role={roleB}
                  phase={phase}
                  tone="sky"
                  showGuides={showGuides}
                  compact
                />
              </div>

              <div class="xt-dossier-compare__bottom">
                <RoleRadar
                  roleA={roleA}
                  roleB={roleB}
                  onExplainMetrics={() => openGuide('radar')}
                />
                <VizFrame
                  title={`Mayores brechas (${roleA.pos_group})`}
                  headerRight={<span class="text-sm text-muted tabular">Top 3 ejes</span>}
                  footerLeft="Δ = diferencia en puntos de percentil"
                  footerRight={`Base: ${roleA.peer_group_n} pares ${roleA.pos_group}`}
                  bodyClass="xt-delta-frame-body"
                >
                  <div class="xt-delta-list tabular">
                    {topDeltas.map((d) => (
                      <div class="xt-delta-item" key={d.label}>
                        <div class="xt-delta-item__top">
                          <span class="xt-delta-item__label">{d.label}</span>
                          <abbr
                            class="xt-abbr xt-delta-item__gap"
                            title={`Diferencia de ${Math.abs(d.diff)} puntos de percentil entre ambos jugadores`}
                          >
                            Δ {Math.abs(d.diff)} pts
                          </abbr>
                        </div>
                        <div class="xt-delta-bars">
                          <div class="xt-delta-bar-row">
                            <span class="xt-delta-bar-row__who">
                              {roleA.player_name.split(' ').slice(-1)[0]}
                            </span>
                            <div class="xt-delta-track">
                              <div
                                class="xt-delta-fill xt-delta-fill--green"
                                style={{ width: `${Math.max(4, d.a.percentile)}%` }}
                              />
                            </div>
                            <span class="xt-delta-bar-row__num">
                              <strong>P{d.a.percentile}</strong> ·{' '}
                              {formatRawMetric(d.a.raw_p90, d.a.unit)}
                            </span>
                          </div>
                          <div class="xt-delta-bar-row">
                            <span class="xt-delta-bar-row__who">
                              {roleB.player_name.split(' ').slice(-1)[0]}
                            </span>
                            <div class="xt-delta-track">
                              <div
                                class="xt-delta-fill xt-delta-fill--sky"
                                style={{ width: `${Math.max(4, d.b.percentile)}%` }}
                              />
                            </div>
                            <span class="xt-delta-bar-row__num xt-text-sky">
                              <strong>P{d.b.percentile}</strong> ·{' '}
                              {formatRawMetric(d.b.raw_p90, d.b.unit)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </VizFrame>
              </div>
            </div>
          ) : (
            <div class="xt-dossier-single">
              <RoleHeatmap
                role={roleA}
                phase={phase}
                showGuides={showGuides}
                headerActions={inlineLayerControls}
              />
              <RoleRadar roleA={roleA} onExplainMetrics={() => openGuide('radar')} />
            </div>
          )}

          {/* Lectura editorial adaptada al modo (individual o contraste A vs. B) */}
          {roleB ? (
            <div class="xt-editorial-brief">
              <div class="xt-editorial-brief__col xt-editorial-brief__col--accent">
                <div class="xt-editorial-brief__k">
                  {roleA.player_name} · {roleA.role_short}
                </div>
                <p>
                  {roleA.anatomy.function_es} {roleA.anatomy.dressing_room_es}
                </p>
              </div>
              <div class="xt-editorial-brief__col xt-editorial-brief__col--sky">
                <div class="xt-editorial-brief__k">
                  {roleB.player_name} · {roleB.role_short}
                </div>
                <p>
                  {roleB.anatomy.function_es} {roleB.anatomy.dressing_room_es}
                </p>
              </div>
            </div>
          ) : (
            <div class="xt-editorial-brief">
              <div class="xt-editorial-brief__col">
                <div class="xt-editorial-brief__k">Función y dilema táctico</div>
                <p>
                  {roleA.anatomy.function_es} {roleA.anatomy.tactical_dilemma_es}
                </p>
              </div>
              <div class="xt-editorial-brief__col xt-editorial-brief__col--accent">
                <div class="xt-editorial-brief__k">Lectura de vestuario</div>
                <p>{roleA.anatomy.dressing_room_es}</p>
              </div>
            </div>
          )}

          {/* Único desplegable específico del jugador (la guía estructural vive en el popup) */}
          <details class="xt-disclosure">
            <summary class="xt-disclosure__summary">
              Ver huella numérica 120×80, firma de radar y trampa de {roleA.player_name}
            </summary>
            <div class="xt-disclosure__body tabular">
              <div class="xt-disclosure__row">
                <span class="xt-disclosure__k">Huella 120×80</span>
                <span>{roleA.anatomy.spatial_signature_es}</span>
              </div>
              <div class="xt-disclosure__row">
                <span class="xt-disclosure__k">Firma en radar</span>
                <span>{roleA.anatomy.data_signature_es}</span>
              </div>
              <div class="xt-disclosure__row xt-disclosure__row--trap">
                <span class="xt-disclosure__k xt-inline-tag">
                  <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>Trampa</span>
                </span>
                <span>{roleA.anatomy.trap_es}</span>
              </div>
            </div>
          </details>
        </div>
      </div>

      <DossierGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        initialTab={guideTab}
        initialPos={roleA.pos_group}
        peerCounts={data.peer_group_meta.counts_by_position}
        roles={data.roles}
      />
    </div>
  );
}

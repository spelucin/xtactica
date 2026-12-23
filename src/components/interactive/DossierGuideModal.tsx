import { useEffect, useRef, useState } from 'preact/hooks';
import {
  Compass,
  Flame,
  Info,
  SlidersHorizontal,
  X,
} from 'lucide-preact';
import { LINE_GLYPH_META, LineGlyph, ROLE_GLYPH_META, RoleGlyph } from '../icons/TacticalIcons';
import {
  formatRawMetric,
  POS_GROUP_TITLES,
  POS_ORDER,
  THERMAL_GRADIENT_CSS,
  type PosGroup,
  type RoleEntry,
} from './roleTypes';
import { POS_RADAR_SUMMARIES, RADAR_METRICS_CATALOG } from '../../data/radarMetricsCatalog';

export type GuideTab = 'overview' | 'radar' | 'heatmap' | 'icons';

export interface DossierGuideModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: GuideTab;
  initialPos?: PosGroup;
  peerCounts: Record<PosGroup, number>;
  roles: RoleEntry[];
}

const GUIDE_TABS: Array<{ id: GuideTab; label: string }> = [
  { id: 'overview', label: 'Estructura y valor n' },
  { id: 'radar', label: 'Métricas del radar' },
  { id: 'heatmap', label: 'Mapa de calor térmico' },
  { id: 'icons', label: 'Iconos (líneas y roles)' },
];

/**
 * Popup dedicado de lectura del Dosier (Ficha 3.3):
 * libera la página de muros de texto explicativos y ofrece bajo demanda:
 * 1) Qué significa el valor n y los percentiles P0–P99.
 * 2) Las 36 métricas exactas del radar (6 por línea) con su mediana P50 real.
 * 3) Escala térmica normalizada del mapa KDE.
 * 4) Catálogo limpio de los iconos de lucide-preact.
 */
export function DossierGuideModal({
  open,
  onClose,
  initialTab = 'overview',
  initialPos = 'MF',
  peerCounts,
  roles,
}: DossierGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>(initialTab);
  const [pos, setPos] = useState<PosGroup>(initialPos);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setPos(initialPos);
  }, [open, initialTab, initialPos]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  // Mapa rápido de mediana real (P50) por métrica de la posición seleccionada
  const sampleRole = roles.find((r) => r.pos_group === pos);
  const medianByKey = new Map<string, { median: number; unit: string }>();
  if (sampleRole) {
    for (const ax of sampleRole.radar) {
      medianByKey.set(ax.key, { median: ax.peer_median, unit: ax.unit });
    }
  }

  const totalPeers = POS_ORDER.reduce((acc, p) => acc + (peerCounts[p] ?? 0), 0);

  return (
    <div
      class="xt-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class="xt-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="xt-guide-modal-title"
      >
        <header class="xt-guide-modal__head">
          <div>
            <h3 id="xt-guide-modal-title" class="xt-guide-modal__title">
              Cómo leer el Dosier de Roles
            </h3>
            <p class="xt-guide-modal__sub tabular">
              {roles.length} perfiles destacados · {totalPeers} futbolistas de referencia (≥ 270&apos;) · 424 partidos reales
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            class="xt-guide-modal__close"
            onClick={onClose}
            aria-label="Cerrar guía del dosier"
          >
            <span>Cerrar</span>
            <X size={15} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <nav class="xt-guide-modal__tabs" role="tablist" aria-label="Secciones de la guía">
          {GUIDE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id ? 'true' : 'false'}
              class={`xt-guide-modal__tab${tab === t.id ? ' is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.id === 'overview' && <Info size={14} strokeWidth={1.75} aria-hidden="true" />}
              {t.id === 'radar' && <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />}
              {t.id === 'heatmap' && <Flame size={14} strokeWidth={1.75} aria-hidden="true" />}
              {t.id === 'icons' && <Compass size={14} strokeWidth={1.75} aria-hidden="true" />}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        <div class="xt-guide-modal__body">
          {tab === 'overview' && (
            <div class="xt-guide-pane">
              <div class="xt-guide-callout">
                <h4>¿Qué significa exactamente el valor <code>n</code>?</h4>
                <p>
                  <strong><code>n</code> es el tamaño real del grupo de pares</strong> contra el que
                  se calcula cada percentil del radar: cuántos futbolistas reales de esa misma
                  posición nominal jugaron al menos <strong>270 minutos</strong> dentro del corpus
                  de 424 partidos (8 competiciones masculinas de StatsBomb Open Data).{' '}
                  <strong>No indica cuántos jugadores hay en el menú izquierdo</strong> (que siempre
                  muestra los 21 perfiles curados).
                </p>
              </div>

              <div class="xt-guide-peers tabular">
                {POS_ORDER.map((p) => (
                  <div class="xt-guide-peer-cell" key={p}>
                    <span class="xt-guide-peer-cell__pos">
                      <LineGlyph pos={p} size={14} title="" />
                      <span>{p}</span>
                    </span>
                    <strong class="xt-guide-peer-cell__n">n = {peerCounts[p]}</strong>
                    <span class="text-sm text-muted">pares ≥ 270&apos;</span>
                  </div>
                ))}
              </div>

              <div class="xt-guide-example">
                <strong>Ejemplo práctico de lectura:</strong> si Florian Wirtz marca{' '}
                <code>P99</code> en <em>Toques Z14 + Área</em> dentro de{' '}
                <code>MF (n = {peerCounts.MF})</code>, significa que su tasa cada 90 minutos supera
                al <strong>99% de los {peerCounts.MF} mediocampistas reales</strong> del grupo de
                pares. Un percentil nunca es un porcentaje de acierto: <code>P50</code> equivale
                siempre a la mediana exacta del grupo.
              </div>

              <div class="xt-guide-glossary tabular">
                <div>
                  <code>P0–P99</code>
                  <span>Posición relativa dentro de los <em>n</em> pares de la misma línea (<code>P50</code> = mediana).</span>
                </div>
                <div>
                  <code>p90</code>
                  <span>Tasa normalizada por cada 90 minutos jugados para comparar ligas y torneos cortos.</span>
                </div>
                <div>
                  <code>PJ · &apos;</code>
                  <span>Partidos jugados (<code>PJ</code>) y minutos reales válidos (<code>517&apos;</code>) en la posición objetivo.</span>
                </div>
                <div>
                  <code>Δ (pts)</code>
                  <span>Brecha en puntos de percentil entre Jugador A (verde) y Jugador B (cobalto).</span>
                </div>
                <div>
                  <code>acc.</code>
                  <span>Número total de acciones registradas en juego abierto en la fase visible del mapa KDE.</span>
                </div>
                <div>
                  <code>HS · Z14</code>
                  <span><em>Half-Spaces</em> (carriles intermedios y: 18–30 / 50–62) y Zona 14 (frontal del área).</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'radar' && (
            <div class="xt-guide-pane">
              <div class="xt-guide-pos-bar" role="tablist" aria-label="Elegir línea para ver sus 6 métricas">
                {POS_ORDER.map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={pos === p ? 'true' : 'false'}
                    class={`xt-guide-pos-btn tabular${pos === p ? ' is-active' : ''}`}
                    onClick={() => setPos(p)}
                  >
                    <LineGlyph pos={p} size={13} title="" />
                    <span>{p}</span>
                    <span class="xt-guide-pos-btn__n">({peerCounts[p]})</span>
                  </button>
                ))}
              </div>

              <p class="xt-guide-lead">
                <strong>{POS_GROUP_TITLES[pos]}</strong> (base: <code>n = {peerCounts[pos]}</code>{' '}
                pares ≥ 270&apos;): {POS_RADAR_SUMMARIES[pos]}
              </p>

              <div class="xt-table-scroll">
                <table class="xt-guide-metrics-table">
                  <thead>
                    <tr>
                      <th>Eje del radar</th>
                      <th>Qué mide (StatsBomb 120×80)</th>
                      <th>Mediana (P50)</th>
                      <th>Qué roles separa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RADAR_METRICS_CATALOG[pos].map((spec) => {
                      const med = medianByKey.get(spec.key);
                      return (
                        <tr key={spec.key}>
                          <td>
                            <strong>{spec.label}</strong>
                            <div class="text-sm text-muted tabular">Unidad: {spec.unit}</div>
                          </td>
                          <td>{spec.definition}</td>
                          <td class="tabular" style="white-space: nowrap;">
                            {med ? formatRawMetric(med.median, med.unit) : '—'}
                          </td>
                          <td>{spec.separates}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'heatmap' && (
            <div class="xt-guide-pane">
              <div class="xt-guide-thermal-box">
                <div class="xt-guide-thermal-bar" style={{ background: THERMAL_GRADIENT_CSS }} />
                <div class="xt-guide-thermal-ticks tabular">
                  <span>0% · Sin actividad</span>
                  <span>25% · Baja</span>
                  <span>50% · Frecuente</span>
                  <span>75% · Alta</span>
                  <span>100% · Pico máximo</span>
                </div>
              </div>

              <div class="xt-guide-glossary">
                <div>
                  <strong>Escala normalizada</strong>
                  <span>
                    Cada mapa suaviza las coordenadas reales con núcleo gaussiano KDE (grilla 30×20
                    celdas de 4×4 yd, σ = 1.35) y normaliza el máximo de cada futbolista a{' '}
                    <code>100%</code>. Así las zonas más calientes (naranja y amarillo brillante)
                    señalan siempre dónde interviene más ese jugador, sin distorsión por minutos
                    jugados.
                  </span>
                </div>
                <div>
                  <strong>Con balón vs. Sin balón</strong>
                  <span>
                    Ambas fases excluyen balón parado (córners, tiros libres, saques de banda) y
                    usan la misma escala térmica para facilitar la lectura: cambia entre fases con
                    el selector superior de la pizarra.
                  </span>
                </div>
                <div>
                  <strong>Cruz mediana y elipse σ</strong>
                  <span>
                    La cruz marca la mediana real <code>(x, y)</code> —inmune a extremos aislados—
                    y el óvalo discontinuo muestra <code>±0.5σ</code> de dispersión espacial. En
                    modo comparación, el punto central verde (A) o cobalto (B) identifica a cada
                    jugador sobre la misma escala de calor.
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'icons' && (
            <div class="xt-guide-pane">
              <p class="xt-guide-lead">
                Todos los iconos de líneas y roles provienen de la librería vectorial{' '}
                <code>Lucide</code> con trazo uniforme, elegidos para leerse de un vistazo sin
                necesidad de memorizar símbolos crípticos.
              </p>

              <h4 class="xt-guide-subhead">6 líneas nominales (menú izquierdo)</h4>
              <div class="xt-guide-grid">
                {POS_ORDER.map((p) => (
                  <div class="xt-guide-cell" key={p}>
                    <span class="xt-guide-cell__head">
                      <LineGlyph pos={p} size={15} title="" />
                      <span>{LINE_GLYPH_META[p].label}</span>
                    </span>
                    <span class="text-muted">{LINE_GLYPH_META[p].motif}</span>
                  </div>
                ))}
              </div>

              <h4 class="xt-guide-subhead">21 arquetipos de rol (cabecera de ficha)</h4>
              <div class="xt-guide-roles-grid">
                {roles.map((r) => (
                  <div class="xt-guide-role-item" key={r.role_id}>
                    <RoleGlyph roleId={r.role_id} size={15} title="" />
                    <div>
                      <strong>{r.role_short}</strong>
                      <span class="text-muted"> — {ROLE_GLYPH_META[r.role_id]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

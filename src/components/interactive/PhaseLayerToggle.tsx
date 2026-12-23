export interface PhaseLayerToggleProps {
  phase: 'on_ball' | 'off_ball';
  onPhaseChange: (phase: 'on_ball' | 'off_ball') => void;
  showGuides?: boolean;
  onToggleGuides?: () => void;
  guidesLabel?: string;
}

/**
 * Control inline ligero compartido para alternar fase (Con balón · Sin balón)
 * y guías opcionales (Carriles / Z14) sin crear barras apiladas.
 */
export function PhaseLayerToggle({
  phase,
  onPhaseChange,
  showGuides,
  onToggleGuides,
  guidesLabel = 'Z14',
}: PhaseLayerToggleProps) {
  return (
    <div class="xt-pitch-layers">
      <button
        type="button"
        class={`xt-layer-link${phase === 'on_ball' ? ' is-active' : ''}`}
        aria-pressed={phase === 'on_ball'}
        title="Acciones en posesión en juego abierto (pases, recepciones, conducciones, regates y remates)"
        onClick={() => onPhaseChange('on_ball')}
      >
        Con balón
      </button>
      <span class="xt-layer-sep" aria-hidden="true">·</span>
      <button
        type="button"
        class={`xt-layer-link${phase === 'off_ball' ? ' is-active is-red' : ''}`}
        aria-pressed={phase === 'off_ball'}
        title="Acciones defensivas sin balón (presiones, duelos, intercepciones, bloqueos y recuperaciones)"
        onClick={() => onPhaseChange('off_ball')}
      >
        Sin balón
      </button>
      {onToggleGuides && (
        <>
          <span class="xt-layer-sep" aria-hidden="true">|</span>
          <button
            type="button"
            class={`xt-layer-link${showGuides ? ' is-active' : ''}`}
            aria-pressed={Boolean(showGuides)}
            title="Mostrar u ocultar la proyección de los 5 carriles verticales y la Zona 14 en 120×80"
            onClick={onToggleGuides}
          >
            {guidesLabel}
          </button>
        </>
      )}
    </div>
  );
}

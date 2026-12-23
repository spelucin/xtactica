import type { ComponentChildren } from 'preact';

export interface VizFrameProps {
  title?: ComponentChildren;
  headerRight?: ComponentChildren;
  footerLeft?: ComponentChildren;
  footerRight?: ComponentChildren;
  bodyClass?: string;
  className?: string;
  children: ComponentChildren;
}

/**
 * Marco visual estándar de xTactica compartido entre gráficos ECharts y paneles
 * analíticos junto a Pitch120x80. Propagando height: 100% y flex: 1 en el cuerpo,
 * garantiza cabeceras y pies exactamente nivelados en rejillas de igual altura.
 */
export function VizFrame({
  title,
  headerRight,
  footerLeft,
  footerRight,
  bodyClass = '',
  className = '',
  children,
}: VizFrameProps) {
  return (
    <div class={`xt-viz-frame${className ? ` ${className}` : ''}`}>
      {(title || headerRight) && (
        <div class="xt-pitch-bar">
          <span class="xt-pitch-bar__title">{title}</span>
          {headerRight && <div class="xt-viz-frame__head-right">{headerRight}</div>}
        </div>
      )}

      <div class={`xt-viz-frame__body${bodyClass ? ` ${bodyClass}` : ''}`}>{children}</div>

      {(footerLeft || footerRight) && (
        <div class="xt-pitch-foot tabular">
          <span>{footerLeft}</span>
          {footerRight && <span class="xt-pitch-foot__source">{footerRight}</span>}
        </div>
      )}
    </div>
  );
}

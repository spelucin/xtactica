import { useEffect, useRef, useState } from 'preact/hooks';
import type { ECharts, ECElementEvent } from 'echarts/core';
import { echarts, ensureEChartsRegistered, type ECOption } from './echartsCore';
import { prefersReducedMotion, XT_FONT_FAMILY } from './xtacticaTheme';

export interface EChartProps {
  option: ECOption;
  ariaLabel: string;
  height?: number | string;
  minHeight?: number;
  className?: string;
  /**
   * Cuando cambia `resetKey` (ej. cambia de grupo posicional con ejes distintos),
   * se aplica `notMerge: true` para limpiar ejes anteriores. En cambios dentro del
   * mismo contexto, se usa `replaceMerge: ['series']` para morphing suave.
   */
  resetKey?: string;
  onHover?: (params: ECElementEvent) => void;
  onClick?: (params: ECElementEvent) => void;
  onMouseOut?: () => void;
  onReady?: (instance: ECharts | null) => void;
}

/**
 * Wrapper Preact + SSR-safe para Apache ECharts (SVGRenderer).
 * - Dispara la animación de entrada justo cuando el gráfico entra en viewport (IntersectionObserver).
 * - Soporta morphing fluido (`replaceMerge: ['series']` + `animationDurationUpdate: 420ms`).
 * - ResizeObserver mantiene las fuentes SVG a píxeles CSS reales.
 * - Respeta `prefers-reduced-motion: reduce`.
 */
export function EChart({
  option,
  ariaLabel,
  height = '100%',
  minHeight = 320,
  className = '',
  resetKey = '',
  onHover,
  onClick,
  onMouseOut,
  onReady,
}: EChartProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);
  const prevResetKeyRef = useRef<string>(resetKey);
  const [inView, setInView] = useState<boolean>(false);

  const hoverCb = useRef(onHover);
  const clickCb = useRef(onClick);
  const outCb = useRef(onMouseOut);
  const readyCb = useRef(onReady);
  hoverCb.current = onHover;
  clickCb.current = onClick;
  outCb.current = onMouseOut;
  readyCb.current = onReady;

  // Dispara la animación de entrada al entrar en viewport por primera vez
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '40px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    ensureEChartsRegistered();
    const chart = echarts.init(el, undefined, { renderer: 'svg' });
    chartRef.current = chart;
    readyCb.current?.(chart);

    const handleOver = (params: ECElementEvent) => hoverCb.current?.(params);
    const handleClick = (params: ECElementEvent) => clickCb.current?.(params);
    const handleGlobalOut = () => outCb.current?.();

    chart.on('mouseover', handleOver);
    chart.on('click', handleClick);
    chart.on('globalout', handleGlobalOut);

    const ro = new ResizeObserver(() => {
      if (!chart.isDisposed()) {
        chart.resize({ animation: { duration: 160, easing: 'cubicOut' } });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.off('mouseover', handleOver);
      chart.off('click', handleClick);
      chart.off('globalout', handleGlobalOut);
      readyCb.current?.(null);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed() || !inView) return;

    const reduced = prefersReducedMotion();
    const shouldHardReset = prevResetKeyRef.current !== resetKey;
    prevResetKeyRef.current = resetKey;

    const merged: ECOption = {
      animation: !reduced,
      animationThreshold: 1200,
      animationDuration: reduced ? 0 : 520,
      animationEasing: 'cubicOut',
      animationDurationUpdate: reduced ? 0 : 420,
      animationEasingUpdate: 'cubicInOut',
      stateAnimation: {
        duration: reduced ? 0 : 190,
        easing: 'cubicOut',
      },
      textStyle: {
        fontFamily: XT_FONT_FAMILY,
      },
      ...option,
    };

    if (shouldHardReset) {
      chart.setOption(merged, { notMerge: true, lazyUpdate: true });
    } else {
      chart.setOption(merged, { replaceMerge: ['series'], lazyUpdate: true });
    }
  }, [option, resetKey, inView]);

  return (
    <div
      ref={hostRef}
      class={`xt-echart-host${className ? ` ${className}` : ''}`}
      style={{
        height: typeof height === 'number' ? `${height}px` : height,
        minHeight: `${minHeight}px`,
      }}
      role="img"
      aria-label={ariaLabel}
    />
  );
}

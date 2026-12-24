export type OutlineKind = 'section' | 'question' | 'interactive' | 'traps' | 'takeaway';

export interface OutlineItem {
  kind: OutlineKind;
  id: string;
  label: string;
  /** Texto corto para el último tramo del breadcrumb. */
  crumb: string;
  meta?: string;
}

/** Partes de la ficha que se resaltan en el índice y en los accesos rápidos. */
export const KEY_KINDS: OutlineKind[] = ['question', 'interactive', 'traps', 'takeaway'];

export const QUICK_LABELS: Record<Exclude<OutlineKind, 'section'>, string> = {
  question: 'Pregunta',
  interactive: 'Interactivo',
  traps: 'Trampas',
  takeaway: 'Vestuario',
};

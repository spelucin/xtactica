import * as echarts from 'echarts/core';
import {
  RadarChart,
  ScatterChart,
  BarChart,
  LineChart,
  type RadarSeriesOption,
  type ScatterSeriesOption,
  type BarSeriesOption,
  type LineSeriesOption,
} from 'echarts/charts';
import {
  GridComponent,
  RadarComponent,
  TooltipComponent,
  MarkLineComponent,
  type GridComponentOption,
  type RadarComponentOption,
  type TooltipComponentOption,
  type MarkLineComponentOption,
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';
import type { ComposeOption } from 'echarts/core';

let registered = false;

export function ensureEChartsRegistered(): void {
  if (registered) return;
  echarts.use([
    SVGRenderer,
    RadarChart,
    ScatterChart,
    BarChart,
    LineChart,
    GridComponent,
    RadarComponent,
    TooltipComponent,
    MarkLineComponent,
    LabelLayout,
  ]);
  registered = true;
}

export type ECOption = ComposeOption<
  | RadarSeriesOption
  | ScatterSeriesOption
  | BarSeriesOption
  | LineSeriesOption
  | GridComponentOption
  | RadarComponentOption
  | TooltipComponentOption
  | MarkLineComponentOption
>;

export { echarts };

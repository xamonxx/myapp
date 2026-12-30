import * as echarts from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, PieChart, TreemapChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';

echarts.use([
  CanvasRenderer,
  BarChart,
  LineChart,
  PieChart,
  TreemapChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  VisualMapComponent,
]);

export type EChartBoxHandle = {
  exportPng: () => string | null;
};

export type EChartBoxProps = {
  option: Record<string, unknown>;
  height?: number;
  accessibilityLabel: string;
};

export const EChartBox = forwardRef<EChartBoxHandle, EChartBoxProps>(function EChartBox(
  { option, height = 220, accessibilityLabel },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useImperativeHandle(ref, () => ({
    exportPng: () => {
      if (!chartRef.current) return null;
      return chartRef.current.getDataURL({ type: 'png', pixelRatio: 2 });
    },
  }));

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const instance = echarts.init(node, undefined, { renderer: 'canvas' });
    chartRef.current = instance;

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            instance.resize();
          })
        : null;
    observer?.observe(node);

    return () => {
      observer?.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(option, { notMerge: true, lazyUpdate: false });
  }, [option]);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ width: '100%', height, minWidth: 0 }}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: `${height}px` }}
      />
    </View>
  );
});

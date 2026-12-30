import SvgChart, { SVGRenderer } from '@wuba/react-native-echarts/svgChart';
import * as echarts from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, PieChart, TreemapChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';

echarts.use([
  SVGRenderer,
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
  const svgRef = useRef<unknown>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const [width, setWidth] = useState(0);

  useImperativeHandle(ref, () => ({
    exportPng: () => null,
  }));

  useEffect(() => {
    if (!svgRef.current || width <= 0) return;
    const instance = echarts.init(svgRef.current as never, undefined, {
      renderer: 'svg',
      width,
      height,
    });
    chartRef.current = instance;
    return () => {
      instance.dispose();
      chartRef.current = null;
    };
  }, [height, width]);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(option, { notMerge: true, lazyUpdate: false });
  }, [option, width, height]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        if (nextWidth > 0 && nextWidth !== width) setWidth(nextWidth);
      }}
      style={{ width: '100%', height, minWidth: 0, overflow: 'hidden' }}
    >
      {width > 0 ? <SvgChart ref={svgRef as never} /> : null}
    </View>
  );
});

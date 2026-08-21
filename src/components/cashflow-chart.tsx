import Svg, { Line, Path } from 'react-native-svg';
import { View } from 'react-native';

import { colors, spacing } from '@/theme';
import { AppText } from './app-text';

type Point = { day: string; income: number; expense: number };

function linePath(values: number[], width: number, height: number, max: number) {
  if (!values.length) return '';
  return values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - (value / max) * (height - 12) - 6;
    return `${index ? 'L' : 'M'} ${x} ${y}`;
  }).join(' ');
}

export function CashflowChart({ data }: { data: Point[] }) {
  const width = 320;
  const height = 112;
  const max = Math.max(1, ...data.flatMap((item) => [item.income, item.expense]));
  return (
    <View accessibilityLabel="Grafik pemasukan dan pengeluaran bulan ini" style={{ gap: spacing.sm }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0.25, 0.5, 0.75].map((position) => <Line key={position} x1="0" x2={width} y1={height * position} y2={height * position} stroke={colors.separator as string} strokeWidth="1" />)}
        {data.length > 0 ? <>
          <Path d={linePath(data.map((item) => item.income), width, height, max)} fill="none" stroke={colors.income} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <Path d={linePath(data.map((item) => item.expense), width, height, max)} fill="none" stroke={colors.expense} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </> : null}
      </Svg>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.income }} /><AppText variant="caption">Masuk</AppText></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.expense }} /><AppText variant="caption">Keluar</AppText></View>
      </View>
    </View>
  );
}

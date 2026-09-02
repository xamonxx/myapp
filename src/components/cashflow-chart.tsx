import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { CashflowPoint } from '@/database/types';
import { colors, font, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatCompactMoney } from '@/utils/currency';
import { formatMonthShort } from '@/utils/date';
import { AppText } from './app-text';

/**
 * Di bawah ambang ini grafik digambar sebagai batang berpasangan. Deret pendek
 * yang sebagian besar nol menghasilkan garis datar berpaku tajam — batang
 * menyampaikan "periode ini nol", bukan "datanya hilang".
 */
const BAR_MODE_MAX_POINTS = 14;
/** Ruang di atas nilai tertinggi supaya puncaknya tidak menempel di tepi. */
const HEADROOM = 1.12;
/** Tinggi batang nol, supaya periode kosong tetap punya jejak yang terlihat. */
const GHOST_BAR = 2;
const TOOLTIP_WIDTH = 158;

type Point = { x: number; y: number };

/** Bucket harian berupa YYYY-MM-DD, bulanan berupa YYYY-MM. */
const isMonthly = (bucket: string) => bucket.length === 7;

function axisLabel(bucket: string) {
  if (isMonthly(bucket)) return formatMonthShort(bucket);
  // Hari dan bulan saja; tahun tidak menambah apa pun pada sumbu yang sempit.
  return `${bucket.slice(8, 10)}/${bucket.slice(5, 7)}`;
}

/**
 * Catmull-Rom diubah menjadi Bézier kubik. Polyline patah membuat setiap
 * lonjakan terlihat seperti paku; kurva menjaga bentuk tren tetap terbaca tanpa
 * memindahkan satu pun titik data.
 */
function smoothPath(points: Point[]) {
  if (points.length < 2) return '';
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const following = points[index + 2] ?? next;
    const c1x = current.x + (next.x - previous.x) / 6;
    const c1y = current.y + (next.y - previous.y) / 6;
    const c2x = next.x - (following.x - current.x) / 6;
    const c2y = next.y - (following.y - current.y) / 6;
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${next.x} ${next.y}`;
  }
  return path;
}

/** Awal, tengah, akhir. Dua label mentok di tepi tidak memberi skala waktu. */
function axisIndexes(length: number) {
  if (length <= 1) return [0];
  if (length === 2) return [0, 1];
  return [...new Set([0, Math.floor((length - 1) / 2), length - 1])];
}

function barGeometry(slot: number) {
  const width = Math.max(3, Math.min(13, slot * 0.3));
  // Jarak di dalam pasangan lebih rapat daripada jarak antar pasangan, sehingga
  // Masuk dan Keluar terbaca sebagai satu periode.
  const innerGap = Math.min(4, slot * 0.06);
  return { width, innerGap };
}

function Legend({ peak }: { peak: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <AppText variant="micro" style={{ flex: 1 }}>Puncak {peak}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.positive }} />
        <AppText variant="micro">Masuk</AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.negative }} />
        <AppText variant="micro">Keluar</AppText>
      </View>
    </View>
  );
}

function Tooltip({ point, centre, width }: { point: CashflowPoint; centre: number; width: number }) {
  const left = Math.min(Math.max(centre - TOOLTIP_WIDTH / 2, 0), Math.max(0, width - TOOLTIP_WIDTH));
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left,
        width: TOOLTIP_WIDTH,
        gap: 1,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
      }}
    >
      <AppText variant="micro">{axisLabel(point.bucket)}</AppText>
      <AppText variant="caption" style={{ color: colors.positive, fontVariant: ['tabular-nums'] }}>
        Masuk {formatCompactMoney(point.income)}
      </AppText>
      <AppText variant="caption" style={{ color: colors.negative, fontVariant: ['tabular-nums'] }}>
        Keluar {formatCompactMoney(point.expense)}
      </AppText>
    </View>
  );
}

export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  const metrics = useMetrics();
  // Lebar diukur, bukan dipatok, agar grafik tetap proporsional di tiap layar.
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const lastIndex = useRef<number | null>(null);
  const height = metrics.chartHeight;

  const peak = Math.max(1, ...data.flatMap((item) => [item.income, item.expense]));
  const ceiling = peak * HEADROOM;
  // Deret sudah diisi nol oleh repository, jadi panjangnya selalu penuh.
  // Yang menandakan "belum ada apa-apa" adalah semua nilainya nol.
  const hasData = data.some((item) => item.income > 0 || item.expense > 0);
  const useBars = data.length <= BAR_MODE_MAX_POINTS;
  const slot = data.length > 0 ? width / data.length : 0;

  // Satu nilai untuk seluruh grafik: batang tumbuh dari garis nol dan area naik
  // dari dasar, tanpa menganimasikan puluhan node SVG satu per satu.
  const reveal = useSharedValue(0);
  useEffect(() => {
    reveal.set(0);
    reveal.set(withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [data, reveal]);
  const revealStyle = useAnimatedStyle(() => ({ opacity: reveal.get(), transform: [{ scaleY: reveal.get() }] }));

  // Gesture dijalankan di JS thread: satu-satunya efeknya adalah menyetel state
  // React, jadi tidak ada gunanya melompat ke worklet lalu kembali tiap frame.
  const scrub = Gesture.Pan()
    // Gulir vertikal tetap milik ScrollView induk; hanya gerak mendatar menyeret penunjuk.
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .runOnJS(true)
    .onBegin((event) => {
      if (!slot || !hasData) return;
      const index = Math.min(data.length - 1, Math.max(0, Math.floor(event.x / slot)));
      lastIndex.current = index;
      setActive(index);
    })
    .onUpdate((event) => {
      if (!slot || !hasData) return;
      const index = Math.min(data.length - 1, Math.max(0, Math.floor(event.x / slot)));
      if (index === lastIndex.current) return;
      lastIndex.current = index;
      setActive(index);
    })
    .onFinalize(() => {
      lastIndex.current = null;
      setActive(null);
    });

  const yFor = (value: number) => height - (value / ceiling) * height;
  const activePoint = active === null ? undefined : data[active];

  return (
    <View
      accessible
      accessibilityLabel={
        hasData
          ? `Grafik arus kas ${data.length} periode, dari ${axisLabel(data[0].bucket)} sampai ${axisLabel(data[data.length - 1].bucket)}. Nilai tertinggi ${formatCompactMoney(peak)}.`
          : 'Grafik arus kas, belum ada data pada rentang ini'
      }
      style={{ gap: spacing.xs }}
    >
      <Legend peak={hasData ? formatCompactMoney(peak) : '—'} />

      <GestureDetector gesture={scrub}>
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height, justifyContent: 'flex-end' }}>
          {width > 0 ? (
            <Animated.View style={[{ height, transformOrigin: 'bottom' }, hasData ? revealStyle : null]}>
              <Svg width={width} height={height}>
                <Defs>
                  <LinearGradient id="cashflowIncome" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.positive} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={colors.positive} stopOpacity={0} />
                  </LinearGradient>
                  <LinearGradient id="cashflowExpense" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.negative} stopOpacity={0.18} />
                    <Stop offset="1" stopColor={colors.negative} stopOpacity={0} />
                  </LinearGradient>
                </Defs>

                {[0.25, 0.5, 0.75].map((position) => (
                  <Line key={position} x1="0" x2={width} y1={height * position} y2={height * position} stroke={colors.borderSubtle as string} strokeWidth="1" />
                ))}
                {/* Garis nol eksplisit: tanpanya batang terlihat menggantung. */}
                <Line x1="0" x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.borderSubtle as string} strokeWidth="1" />

                {hasData && active !== null ? (
                  <Line
                    x1={slot * (active + 0.5)}
                    x2={slot * (active + 0.5)}
                    y1={0}
                    y2={height}
                    stroke={colors.textTertiary as string}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                ) : null}

                {hasData && useBars
                  ? data.flatMap((item, index) => {
                    const centre = slot * (index + 0.5);
                    const { width: barWidth, innerGap } = barGeometry(slot);
                    const dim = active !== null && active !== index ? 0.35 : 1;
                    const radiusOf = Math.min(3, barWidth / 2);
                    const inHeight = Math.max(GHOST_BAR, height - yFor(item.income));
                    const outHeight = Math.max(GHOST_BAR, height - yFor(item.expense));
                    return [
                      <Rect
                        key={`${item.bucket}-in`}
                        x={centre - barWidth - innerGap / 2}
                        y={height - inHeight}
                        width={barWidth}
                        height={inHeight}
                        rx={radiusOf}
                        fill={colors.positive}
                        fillOpacity={item.income > 0 ? dim : dim * 0.3}
                      />,
                      <Rect
                        key={`${item.bucket}-out`}
                        x={centre + innerGap / 2}
                        y={height - outHeight}
                        width={barWidth}
                        height={outHeight}
                        rx={radiusOf}
                        fill={colors.negative}
                        fillOpacity={item.expense > 0 ? dim : dim * 0.3}
                      />,
                    ];
                  })
                  : null}

                {hasData && !useBars ? (
                  <AreaSeries data={data} width={width} height={height} yFor={yFor} />
                ) : null}
              </Svg>
            </Animated.View>
          ) : null}

          {!hasData && width > 0 ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <AppText variant="caption" style={{ textAlign: 'center' }}>Belum ada arus kas pada rentang ini</AppText>
              <AppText variant="micro" style={{ textAlign: 'center' }}>Grafik muncul setelah transaksi pertama</AppText>
            </View>
          ) : null}

          {activePoint && active !== null ? (
            <Tooltip point={activePoint} centre={slot * (active + 0.5)} width={width} />
          ) : null}
        </View>
      </GestureDetector>

      {hasData && width > 0 ? (
        <View style={{ flexDirection: 'row' }}>
          {axisIndexes(data.length).map((index, position, all) => (
            <AppText
              key={data[index].bucket}
              variant="micro"
              style={{
                flex: 1,
                fontFamily: font.medium,
                textAlign: position === 0 ? 'left' : position === all.length - 1 ? 'right' : 'center',
              }}
            >
              {axisLabel(data[index].bucket)}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function AreaSeries({
  data,
  width,
  height,
  yFor,
}: {
  data: CashflowPoint[];
  width: number;
  height: number;
  yFor: (value: number) => number;
}) {
  const xs = data.map((_, index) => (data.length === 1 ? width / 2 : (index / (data.length - 1)) * width));
  const income = smoothPath(data.map((item, index) => ({ x: xs[index], y: yFor(item.income) })));
  const expense = smoothPath(data.map((item, index) => ({ x: xs[index], y: yFor(item.expense) })));

  return (
    <>
      <Path d={`${income} L ${width} ${height} L 0 ${height} Z`} fill="url(#cashflowIncome)" />
      <Path d={`${expense} L ${width} ${height} L 0 ${height} Z`} fill="url(#cashflowExpense)" />
      <Path d={expense} fill="none" stroke={colors.negative} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={income} fill="none" stroke={colors.positive} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

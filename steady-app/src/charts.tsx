import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text } from 'react-native-svg';
import { fmtShort } from './dates';
import { useApp } from './ctx';
import { T } from './ui';

export interface Point { date: string; value: number | null }
// SVG text on web would otherwise fall back to a serif face.
const FONT = Platform.OS === 'web' ? { fontFamily: 'system-ui, sans-serif' } : {};
const H = 170, L = 38, R = 14, TOP = 12, B = 24;

/** One-series line or bar chart. Tap or hover a column to read its value. */
export function Chart({ points, type, unit, name }: { points: Point[]; type: 'line' | 'bar'; unit: string; name: string }) {
  const { theme } = useApp();
  const [w, setW] = useState(320);
  const [sel, setSel] = useState<number | null>(null);
  const vals = points.filter((p) => p.value != null).map((p) => p.value as number);
  if (!vals.length) return <T muted>Nothing to chart yet. It fills in as you log.</T>;

  let min = 0, max = unit === '%' ? 100 : Math.max(...vals);
  if (type === 'line') {
    min = Math.min(...vals); max = Math.max(...vals);
    const pad = Math.max(1, (max - min) * 0.2);
    min = Math.max(0, Math.floor(min - pad)); max = Math.ceil(max + pad);
  }
  if (max === min) max = min + 1;
  const n = points.length;
  const step = (w - L - R) / n;
  const x = (i: number) => L + step * (i + 0.5);
  const y = (v: number) => TOP + (1 - (v - min) / (max - min)) * (H - TOP - B);
  const ticks = [min, (min + max) / 2, max];
  const shown = points.map((p, i) => ({ ...p, i })).filter((p) => p.value != null) as { date: string; value: number; i: number }[];
  const last = shown[shown.length - 1];
  const picked = sel != null && points[sel]?.value != null ? { ...points[sel], i: sel } : last;
  const bw = Math.max(2, Math.min(24, step - 2));
  const bar = (i: number, v: number) => {
    const h = Math.max(1, y(min) - y(v)), r = Math.min(4, bw / 2, h), l = x(i) - bw / 2;
    return `M${l} ${y(min)}V${y(v) + r}Q${l} ${y(v)} ${l + r} ${y(v)}H${l + bw - r}Q${l + bw} ${y(v)} ${l + bw} ${y(v) + r}V${y(min)}Z`;
  };

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch', gap: 4 }}>
      <T size={13} muted><T size={13} bold>{picked.value}{unit}</T> on {fmtShort(picked.date)}</T>
      <View accessibilityLabel={`${name}. Latest ${last.value}${unit} on ${fmtShort(last.date)}.`}>
        <Svg width={w} height={H}>
          {ticks.map((t) => (
            <React.Fragment key={t}>
              <Line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke={theme.line} strokeWidth={1} />
              <Text {...FONT} x={L - 6} y={y(t) + 4} fontSize={11} fill={theme.muted} textAnchor="end">{String(Math.round(t * 10) / 10)}</Text>
            </React.Fragment>
          ))}
          {type === 'bar' && shown.map((p) => <Path key={p.date} d={bar(p.i, p.value)} fill={theme.accent} opacity={sel == null || sel === p.i ? 1 : 0.55} />)}
          {type === 'line' && (
            <>
              <Path d={shown.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)} ${y(p.value)}`).join('')} stroke={theme.accent} strokeWidth={2} fill="none" strokeLinejoin="round" />
              {shown.map((p) => <Circle key={p.date} cx={x(p.i)} cy={y(p.value)} r={p.i === picked.i ? 6 : 4} fill={theme.accent} stroke={theme.surface} strokeWidth={2} />)}
            </>
          )}
          <Text {...FONT} x={L} y={H - 6} fontSize={11} fill={theme.muted}>{fmtShort(points[0].date)}</Text>
          {n > 1 && <Text {...FONT} x={w - R} y={H - 6} fontSize={11} fill={theme.muted} textAnchor="end">{fmtShort(points[n - 1].date)}</Text>}
          {points.map((p, i) => <Rect key={p.date} x={x(i) - step / 2} y={0} width={step} height={H} fill="transparent" onPress={() => setSel(i)} {...({ onMouseEnter: () => setSel(i) } as object)} />)}
        </Svg>
      </View>
    </View>
  );
}

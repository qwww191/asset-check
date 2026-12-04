import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { CategoryTotal } from '@/db/types';
import { formatBaht } from '@/lib/money';
import { colors, font, radius, space } from '@/lib/theme';
import { Icon } from './Icon';
import { Card, SectionTitle, Segmented } from './ui';

type ChartMode = 'bar' | 'donut';

type CategoryChartProps = {
  data: CategoryTotal[];
  total: number;
};

const DONUT_SIZE = 184;
const DONUT_STROKE = 24;
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE) / 2;
const DONUT_CENTER = DONUT_SIZE / 2;
/** ช่องว่างระหว่างชิ้นโดนัท (พิกเซลตามแนวเส้นรอบวง) */
const DONUT_GAP = 2;
const BAR_HEIGHT = 8;

function polar(angle: number): { x: number; y: number } {
  return {
    x: DONUT_CENTER + DONUT_RADIUS * Math.cos(angle),
    y: DONUT_CENTER + DONUT_RADIUS * Math.sin(angle),
  };
}

/** เส้นโค้งของชิ้นโดนัท เริ่มจากตำแหน่ง 12 นาฬิกา วนตามเข็ม */
function arcPath(startFraction: number, endFraction: number): string {
  const offset = -Math.PI / 2;
  const start = polar(offset + startFraction * Math.PI * 2);
  const end = polar(offset + endFraction * Math.PI * 2);
  const largeArc = endFraction - startFraction > 0.5 ? 1 : 0;
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${DONUT_RADIUS} ${DONUT_RADIUS} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}

function percentLabel(value: number, total: number): string {
  if (total <= 0) return '0%';
  const percent = (value / total) * 100;
  if (percent > 0 && percent < 1) return '<1%';
  return `${Math.round(percent)}%`;
}

/**
 * สรุปสัดส่วนรายจ่ายตามหมวดหมู่ สลับได้ระหว่างกราฟแท่งแนวนอนกับโดนัท
 * - ทุกแถวมีชื่อหมวด ไอคอน และตัวเลขกำกับเสมอ จึงไม่ต้องอาศัยสีอย่างเดียวในการแยกหมวด
 * - แตะแถวเพื่อเน้นหมวดนั้นบนกราฟ
 */
export function CategoryChart({ data, total }: CategoryChartProps) {
  const [mode, setMode] = useState<ChartMode>('bar');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const rows = data.filter((row) => row.total > 0);
  const selected = rows.find((row) => row.category_id === selectedId) ?? null;
  const maxTotal = rows.reduce((max, row) => Math.max(max, row.total), 0);

  const toggle = (id: number) => setSelectedId(selectedId === id ? null : id);

  // คำนวณตำแหน่งชิ้นโดนัทแบบสะสม
  const gapFraction = rows.length > 1 ? DONUT_GAP / (2 * Math.PI * DONUT_RADIUS) : 0;
  let cursor = 0;
  const segments = rows.map((row) => {
    const fraction = total > 0 ? row.total / total : 0;
    const start = cursor;
    cursor += fraction;
    const visibleEnd = Math.max(start + 0.002, cursor - gapFraction);
    return { row, start, end: Math.min(visibleEnd, 1) };
  });

  return (
    <Card style={styles.card}>
      <SectionTitle title="แยกตามหมวดหมู่" />
      <Segmented<ChartMode>
        options={[
          { key: 'bar', label: 'กราฟแท่ง', icon: 'bar-chart' },
          { key: 'donut', label: 'โดนัท', icon: 'pie-chart' },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'donut' ? (
        <View style={styles.donutWrap}>
          <Svg width={DONUT_SIZE} height={DONUT_SIZE} accessibilityLabel="กราฟโดนัทสัดส่วนรายจ่ายตามหมวดหมู่">
            <Circle
              cx={DONUT_CENTER}
              cy={DONUT_CENTER}
              r={DONUT_RADIUS}
              stroke={colors.track}
              strokeWidth={DONUT_STROKE}
              fill="none"
            />
            {segments.length === 1 && segments[0] !== undefined ? (
              <Circle
                cx={DONUT_CENTER}
                cy={DONUT_CENTER}
                r={DONUT_RADIUS}
                stroke={segments[0].row.color}
                strokeWidth={DONUT_STROKE}
                fill="none"
              />
            ) : (
              segments.map((segment) => (
                <Path
                  key={segment.row.category_id}
                  d={arcPath(segment.start, segment.end)}
                  stroke={segment.row.color}
                  strokeWidth={DONUT_STROKE}
                  strokeLinecap="butt"
                  fill="none"
                  opacity={selectedId === null || selectedId === segment.row.category_id ? 1 : 0.25}
                />
              ))
            )}
          </Svg>
          <View style={styles.donutCenter}>
            <Text style={styles.donutCaption} numberOfLines={1}>
              {selected !== null ? selected.name : 'รวมทั้งหมด'}
            </Text>
            <Text style={styles.donutValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatBaht(selected !== null ? selected.total : total)}
            </Text>
            {selected !== null ? (
              <Text style={styles.donutCaption}>{percentLabel(selected.total, total)}</Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.rows}>
        {rows.map((row) => {
          const isSelected = row.category_id === selectedId;
          const dimmed = selectedId !== null && !isSelected;
          const barPercent = maxTotal > 0 ? Math.max(2, (row.total / maxTotal) * 100) : 0;
          return (
            <Pressable
              key={row.category_id}
              accessibilityRole="button"
              accessibilityLabel={`${row.name} ${formatBaht(row.total)} คิดเป็น ${percentLabel(row.total, total)}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => toggle(row.category_id)}
              style={({ pressed }) => [
                styles.row,
                isSelected && styles.rowSelected,
                dimmed && styles.rowDimmed,
                pressed && styles.pressed,
              ]}>
              <View style={styles.rowHead}>
                <View style={[styles.swatch, { backgroundColor: row.color }]}>
                  <Icon name={row.icon} size={13} color="#FFFFFF" />
                </View>
                <Text style={styles.rowName} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={styles.rowPercent}>{percentLabel(row.total, total)}</Text>
                <Text style={styles.rowAmount}>{formatBaht(row.total)}</Text>
              </View>
              {mode === 'bar' ? (
                <Svg width="100%" height={BAR_HEIGHT}>
                  <Rect x={0} y={0} width="100%" height={BAR_HEIGHT} rx={BAR_HEIGHT / 2} fill={colors.track} />
                  <Rect
                    x={0}
                    y={0}
                    width={`${barPercent}%`}
                    height={BAR_HEIGHT}
                    rx={BAR_HEIGHT / 2}
                    fill={row.color}
                  />
                </Svg>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  donutWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm },
  donutCenter: {
    position: 'absolute',
    width: DONUT_SIZE - DONUT_STROKE * 2 - 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCaption: { ...font.caption, color: colors.muted },
  donutValue: { ...font.heading, fontSize: 20, color: colors.ink, fontVariant: ['tabular-nums'] },
  rows: { gap: space.xs },
  row: {
    gap: 6,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  rowSelected: { backgroundColor: colors.bg },
  rowDimmed: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowName: { ...font.body, color: colors.ink, flex: 1 },
  rowPercent: { ...font.caption, color: colors.muted, fontVariant: ['tabular-nums'] },
  rowAmount: {
    ...font.bodyStrong,
    color: colors.ink,
    minWidth: 84,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});

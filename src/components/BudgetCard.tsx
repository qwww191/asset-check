import { StyleSheet, Text, View } from 'react-native';

import { currentMonthKey, daysInMonth, formatThaiMonth, parseISODate, todayISO } from '@/lib/date';
import { formatBaht } from '@/lib/money';
import { colors, font, radius, space } from '@/lib/theme';
import { Icon } from './Icon';
import { Button, Card } from './ui';

type BudgetCardProps = {
  month: string;
  total: number;
  budget: number | null;
  onSetBudget: () => void;
};

type BudgetState = 'ok' | 'near' | 'over';

/** เกณฑ์เปลี่ยนสีแถบ: ใช้ถึง 80% ของงบ = ใกล้เต็ม, ครบ 100% ขึ้นไป = เกินงบ */
const NEAR_THRESHOLD = 0.8;

const STATE_STYLE: Record<BudgetState, { fill: string; ink: string; icon: string; label: string }> = {
  ok: { fill: colors.primary, ink: colors.primary, icon: 'checkmark-circle', label: 'อยู่ในงบ' },
  near: { fill: colors.warn, ink: colors.warnInk, icon: 'alert-circle', label: 'ใกล้เต็มงบ' },
  over: { fill: colors.danger, ink: colors.dangerInk, icon: 'warning', label: 'เกินงบแล้ว' },
};

/**
 * การ์ดสรุปยอดจ่ายของเดือนเทียบกับงบ
 * แถบความคืบหน้าเปลี่ยนสีเมื่อใกล้/เกินงบ และมีขีด "วันนี้" บอกว่าเดือนผ่านมาแล้วเท่าไร
 * ถ้าแถบสีวิ่งนำขีด แปลว่าใช้เงินเร็วกว่าจังหวะของเดือน
 */
export function BudgetCard({ month, total, budget, onSetBudget }: BudgetCardProps) {
  const hasBudget = budget !== null && budget > 0;
  const ratio = hasBudget ? total / budget : 0;
  const state: BudgetState = ratio >= 1 ? 'over' : ratio >= NEAR_THRESHOLD ? 'near' : 'ok';
  const look = STATE_STYLE[state];

  const isCurrentMonth = month === currentMonthKey();
  const totalDays = daysInMonth(month);
  const dayOfMonth = parseISODate(todayISO())?.getDate() ?? 1;
  const elapsed = isCurrentMonth ? dayOfMonth / totalDays : 1;
  const daysLeft = isCurrentMonth ? totalDays - dayOfMonth + 1 : 0;

  const fillPercent = Math.max(0, Math.min(100, ratio * 100));
  const pacePercent = Math.max(0, Math.min(100, elapsed * 100));
  const remaining = hasBudget ? budget - total : 0;

  let hint = '';
  if (hasBudget) {
    if (remaining < 0) {
      hint = `เกินงบมา ${formatBaht(Math.abs(remaining))}`;
    } else if (isCurrentMonth && daysLeft > 0) {
      hint = `เหลือ ${formatBaht(remaining)} ใช้ได้อีกวันละ ${formatBaht(Math.floor(remaining / daysLeft))} (${daysLeft} วัน)`;
    } else {
      hint = `เหลือ ${formatBaht(remaining)}`;
    }
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.caption}>จ่ายไปแล้วใน{formatThaiMonth(month)}</Text>
      <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
        {formatBaht(total)}
      </Text>

      {hasBudget ? (
        <View style={styles.meterBlock}>
          <View
            style={styles.meter}
            accessibilityRole="progressbar"
            accessibilityLabel={`ใช้ไป ${Math.round(ratio * 100)} เปอร์เซ็นต์ของงบ ${look.label}`}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(fillPercent) }}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${fillPercent}%`, backgroundColor: look.fill }]} />
            </View>
            {isCurrentMonth ? <View style={[styles.paceTick, { left: `${pacePercent}%` }]} /> : null}
          </View>

          <View style={styles.meterLabels}>
            <View style={styles.status}>
              <Icon name={look.icon} size={16} color={look.ink} />
              <Text style={[styles.statusText, { color: look.ink }]}>
                {look.label} {Math.round(ratio * 100)}%
              </Text>
            </View>
            <Text style={styles.budgetText}>งบ {formatBaht(budget)}</Text>
          </View>

          <Text style={styles.hint}>{hint}</Text>
          {isCurrentMonth ? (
            <View style={styles.legend}>
              <View style={styles.legendTick} />
              <Text style={styles.legendText}>ขีดบนแถบคือวันนี้ของเดือน</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.noBudget}>
          <Text style={styles.hint}>ยังไม่ได้ตั้งงบรายเดือน ตั้งไว้เพื่อดูว่าเหลือใช้ได้อีกเท่าไร</Text>
          <Button label="ตั้งงบรายเดือน" icon="wallet" variant="secondary" compact onPress={onSetBudget} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  caption: { ...font.caption, color: colors.muted },
  total: { ...font.display, color: colors.ink, fontVariant: ['tabular-nums'] },
  meterBlock: { marginTop: space.sm, gap: space.sm },
  meter: { height: 22, justifyContent: 'center' },
  track: {
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  fill: { height: 12, borderRadius: radius.pill },
  paceTick: {
    position: 'absolute',
    top: 0,
    width: 3,
    height: 22,
    marginLeft: -1.5,
    borderRadius: 2,
    backgroundColor: colors.ink,
  },
  meterLabels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  statusText: { ...font.bodyStrong },
  budgetText: { ...font.caption, color: colors.muted, fontVariant: ['tabular-nums'] },
  hint: { ...font.body, color: colors.inkSoft },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendTick: { width: 3, height: 14, borderRadius: 2, backgroundColor: colors.ink },
  legendText: { ...font.micro, color: colors.muted },
  noBudget: { marginTop: space.sm, gap: space.md, alignItems: 'flex-start' },
});

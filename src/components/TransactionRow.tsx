import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TransactionRow as TransactionRowData } from '@/db/types';
import { formatRelativeDay } from '@/lib/date';
import { formatBaht } from '@/lib/money';
import { colors, font, space } from '@/lib/theme';
import { Icon } from './Icon';

type TransactionRowProps = {
  item: TransactionRowData;
  /** แสดงวันที่ใต้ชื่อรายการ (ปิดเมื่อรายการถูกจัดกลุ่มตามวันอยู่แล้ว) */
  showDate?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

const SOURCE_ICONS: Record<string, string> = {
  slip: 'scan',
  text: 'sparkles',
};

export function TransactionRow({ item, showDate = true, onPress, onLongPress }: TransactionRowProps) {
  const title = item.note !== '' ? item.note : item.category_name;
  const details: string[] = [];
  if (item.note !== '') details.push(item.category_name);
  if (showDate) details.push(formatRelativeDay(item.date));
  const sourceIcon = SOURCE_ICONS[item.source];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} ${formatBaht(item.amount)} หมวด ${item.category_name}`}
      accessibilityHint={onPress !== undefined ? 'แตะเพื่อแก้ไข กดค้างเพื่อลบ' : undefined}
      disabled={onPress === undefined && onLongPress === undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.iconWrap, { backgroundColor: item.category_color }]}>
        <Icon name={item.category_icon} size={18} color="#FFFFFF" />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {details.length > 0 || sourceIcon !== undefined ? (
          <View style={styles.detailRow}>
            {sourceIcon !== undefined ? <Icon name={sourceIcon} size={12} color={colors.faint} /> : null}
            <Text style={styles.detail} numberOfLines={1}>
              {details.join('  |  ')}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.amount}>{formatBaht(item.amount)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingVertical: space.sm },
  pressed: { opacity: 0.6 },
  iconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  title: { ...font.bodyStrong, color: colors.ink },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  detail: { ...font.caption, color: colors.muted, flexShrink: 1 },
  amount: { ...font.bodyStrong, color: colors.ink, fontVariant: ['tabular-nums'] },
});

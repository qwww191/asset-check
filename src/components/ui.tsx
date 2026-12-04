import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewProps } from 'react-native';

import { colors, font, radius, space } from '@/lib/theme';
import { Icon } from './Icon';

type ViewStyleProp = ViewProps['style'];

/* ---------- การ์ด ---------- */

export function Card({ children, style }: { children: ReactNode; style?: ViewStyleProp }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/* ---------- ปุ่ม ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyleProp;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  compact = false,
  style,
}: ButtonProps) {
  const inactive = disabled || loading;
  const textColor =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.dangerInk
        : variant === 'ghost'
          ? colors.primary
          : colors.ink;
  const background =
    variant === 'primary'
      ? styles.buttonPrimary
      : variant === 'danger'
        ? styles.buttonDanger
        : variant === 'ghost'
          ? styles.buttonGhost
          : styles.buttonSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        background,
        pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon !== undefined ? <Icon name={icon} size={compact ? 18 : 20} color={textColor} /> : null}
          <Text style={[styles.buttonLabel, { color: textColor }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------- ชิปตัวเลือก ---------- */

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: string;
  /** สีของจุด/ไอคอนนำหน้า (ใช้บอกหมวดหมู่) ตัวหนังสือยังใช้สีหมึกปกติ */
  accent?: string;
};

export function Chip({ label, selected, onPress, icon, accent }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
      {icon !== undefined ? (
        <Icon name={icon} size={16} color={accent ?? (selected ? colors.primary : colors.muted)} />
      ) : accent !== undefined ? (
        <View style={[styles.dot, { backgroundColor: accent }]} />
      ) : null}
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- แถบเลือกโหมด ---------- */

type SegmentedOption<T extends string> = { key: T; label: string; icon?: string };

type SegmentedProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (key: T) => void;
};

export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.key)}
            style={({ pressed }) => [styles.segment, active && styles.segmentActive, pressed && styles.pressed]}>
            {option.icon !== undefined ? (
              <Icon name={option.icon} size={16} color={active ? colors.primary : colors.muted} />
            ) : null}
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- แถบแจ้งข้อความ ---------- */

type NoticeTone = 'info' | 'success' | 'warn' | 'error';

type NoticeProps = {
  tone: NoticeTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyleProp;
};

const NOTICE_TONES: Record<NoticeTone, { background: string; ink: string; icon: string }> = {
  info: { background: colors.infoSoft, ink: colors.infoInk, icon: 'information-circle' },
  success: { background: colors.primarySoft, ink: colors.primary, icon: 'checkmark-circle' },
  warn: { background: colors.warnSoft, ink: colors.warnInk, icon: 'alert-circle' },
  error: { background: colors.dangerSoft, ink: colors.dangerInk, icon: 'close-circle' },
};

export function Notice({ tone, message, actionLabel, onAction, style }: NoticeProps) {
  const palette = NOTICE_TONES[tone];
  return (
    <View
      accessibilityRole="alert"
      style={[styles.notice, { backgroundColor: palette.background }, style]}>
      <Icon name={palette.icon} size={20} color={palette.ink} />
      <View style={styles.noticeBody}>
        <Text style={[styles.noticeText, { color: palette.ink }]}>{message}</Text>
        {actionLabel !== undefined && onAction !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            hitSlop={8}
            style={({ pressed }) => [styles.noticeAction, pressed && styles.pressed]}>
            <Text style={[styles.noticeActionLabel, { color: palette.ink }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/* ---------- หัวข้อย่อย / สถานะว่าง ---------- */

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right ?? null}
    </View>
  );
}

export function FieldLabel({ children }: { children: string }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

type EmptyStateProps = {
  icon: string;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon, title, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {actionLabel !== undefined && onAction !== undefined ? (
        <Button label={actionLabel} onPress={onAction} compact style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

/** ปุ่มไอคอนล้วน พื้นที่แตะอย่างน้อย 44x44 */
export function IconButton({
  icon,
  label,
  onPress,
  color = colors.ink,
  disabled = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.inactive]}>
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },

  button: {
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonCompact: { minHeight: 44, paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  buttonDanger: { backgroundColor: colors.dangerSoft },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonLabel: { ...font.bodyStrong, fontSize: 16 },
  pressed: { opacity: 0.7 },
  inactive: { opacity: 0.45 },

  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipLabel: { ...font.body, color: colors.inkSoft },
  chipLabelSelected: { color: colors.ink, fontWeight: '600' },
  dot: { width: 10, height: 10, borderRadius: 5 },

  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.track,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space.xs,
  },
  segmentActive: { backgroundColor: colors.card },
  segmentLabel: { ...font.caption, fontSize: 14, color: colors.muted },
  segmentLabelActive: { color: colors.ink, fontWeight: '600' },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
  },
  noticeBody: { flex: 1, gap: space.xs },
  noticeText: { ...font.body },
  noticeAction: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  noticeActionLabel: { ...font.bodyStrong, textDecorationLine: 'underline' },

  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  sectionTitle: { ...font.heading, color: colors.ink },
  fieldLabel: { ...font.caption, color: colors.muted, marginBottom: space.sm },

  empty: { alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  emptyTitle: { ...font.heading, color: colors.ink, textAlign: 'center' },
  emptyMessage: { ...font.body, color: colors.muted, textAlign: 'center', marginTop: space.xs },
  emptyAction: { marginTop: space.lg },

  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

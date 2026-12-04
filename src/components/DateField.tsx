import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  TH_WEEKDAYS_SHORT,
  buildCalendar,
  formatThaiDate,
  formatThaiMonth,
  isoFromParts,
  monthKeyOf,
  shiftDay,
  shiftMonth,
  todayISO,
} from '@/lib/date';
import { colors, font, radius, space } from '@/lib/theme';
import { Chip, IconButton } from './ui';

type DateFieldProps = {
  /** วันที่รูปแบบ YYYY-MM-DD */
  value: string;
  onChange: (iso: string) => void;
};

/**
 * ช่องเลือกวันที่: ปุ่มลัด "วันนี้ / เมื่อวาน" และปฏิทินที่กางออกในหน้าเดียวกัน
 * (เขียนเองทั้งหมด จึงไม่ต้องพึ่งไลบรารี date picker เพิ่ม)
 */
export function DateField({ value, onChange }: DateFieldProps) {
  const today = todayISO();
  const yesterday = shiftDay(today, -1);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(monthKeyOf(value));

  const isOther = value !== today && value !== yesterday;
  const weeks = buildCalendar(viewMonth);

  const toggleCalendar = () => {
    if (!open) setViewMonth(monthKeyOf(value));
    setOpen(!open);
  };

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <View style={styles.chips}>
        <Chip label="วันนี้" selected={value === today} onPress={() => pick(today)} />
        <Chip label="เมื่อวาน" selected={value === yesterday} onPress={() => pick(yesterday)} />
        <Chip
          label={isOther ? formatThaiDate(value) : 'เลือกวัน'}
          icon="calendar"
          selected={isOther || open}
          onPress={toggleCalendar}
        />
      </View>

      {open ? (
        <View style={styles.calendar}>
          <View style={styles.monthRow}>
            <IconButton
              icon="chevron-back"
              label="เดือนก่อนหน้า"
              onPress={() => setViewMonth(shiftMonth(viewMonth, -1))}
            />
            <Text style={styles.monthLabel}>{formatThaiMonth(viewMonth)}</Text>
            <IconButton
              icon="chevron-forward"
              label="เดือนถัดไป"
              onPress={() => setViewMonth(shiftMonth(viewMonth, 1))}
            />
          </View>

          <View style={styles.week}>
            {TH_WEEKDAYS_SHORT.map((name) => (
              <Text key={name} style={styles.weekday}>
                {name}
              </Text>
            ))}
          </View>

          {weeks.map((week, weekIndex) => (
            <View key={`${viewMonth}-${weekIndex}`} style={styles.week}>
              {week.map((day, dayIndex) => {
                if (day === null) {
                  return <View key={`empty-${dayIndex}`} style={styles.dayCell} />;
                }
                const iso = isoFromParts(viewMonth, day);
                const selected = iso === value;
                const isToday = iso === today;
                return (
                  <Pressable
                    key={iso}
                    accessibilityRole="button"
                    accessibilityLabel={formatThaiDate(iso)}
                    accessibilityState={{ selected }}
                    onPress={() => pick(iso)}
                    style={({ pressed }) => [styles.dayCell, pressed && styles.pressed]}>
                    <View style={[styles.day, isToday && styles.dayToday, selected && styles.daySelected]}>
                      <Text style={[styles.dayLabel, selected && styles.dayLabelSelected]}>{day}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  calendar: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.sm,
  },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthLabel: { ...font.bodyStrong, color: colors.ink },
  week: { flexDirection: 'row' },
  weekday: { ...font.micro, flex: 1, textAlign: 'center', color: colors.muted, paddingVertical: space.xs },
  dayCell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayToday: { borderWidth: 1, borderColor: colors.primary },
  daySelected: { backgroundColor: colors.primary },
  dayLabel: { ...font.body, color: colors.ink },
  dayLabelSelected: { color: colors.onPrimary, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});

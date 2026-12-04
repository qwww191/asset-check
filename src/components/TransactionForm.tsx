import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { Category } from '@/db/types';
import { amountToInput, parseAmount, sanitizeAmountInput } from '@/lib/money';
import { isValidISODate, todayISO } from '@/lib/date';
import { colors, font, radius, space } from '@/lib/theme';
import { CategoryPicker } from './CategoryPicker';
import { DateField } from './DateField';
import { FieldLabel } from './ui';

/** ค่าที่ผู้ใช้กำลังกรอกในฟอร์ม (ยอดเงินเก็บเป็นข้อความระหว่างพิมพ์) */
export type FormValue = {
  amountText: string;
  categoryId: number | null;
  note: string;
  date: string;
};

export type ValidForm = {
  amount: number;
  categoryId: number;
  note: string;
  date: string;
};

export function emptyForm(defaultCategoryId: number | null = null): FormValue {
  return { amountText: '', categoryId: defaultCategoryId, note: '', date: todayISO() };
}

export function formFromValues(values: { amount: number; categoryId: number | null; note: string; date: string }): FormValue {
  return {
    amountText: amountToInput(values.amount),
    categoryId: values.categoryId,
    note: values.note,
    date: isValidISODate(values.date) ? values.date : todayISO(),
  };
}

/** ตรวจฟอร์ม: คืนค่าที่พร้อมบันทึก หรือข้อความบอกสิ่งที่ต้องแก้ */
export function validateForm(value: FormValue): { ok: true; data: ValidForm } | { ok: false; message: string } {
  const amount = parseAmount(value.amountText);
  if (amount === null) return { ok: false, message: 'ใส่ยอดเงินที่มากกว่า 0 ก่อน' };
  if (value.categoryId === null) return { ok: false, message: 'เลือกหมวดหมู่ก่อน' };
  if (!isValidISODate(value.date)) return { ok: false, message: 'วันที่ไม่ถูกต้อง เลือกวันใหม่อีกครั้ง' };
  return { ok: true, data: { amount, categoryId: value.categoryId, note: value.note.trim(), date: value.date } };
}

type TransactionFormProps = {
  value: FormValue;
  onChange: (next: FormValue) => void;
  categories: Category[];
  /** แสดงช่องยอดเงินขนาดเล็กลง (ใช้ตอนแก้รายการย่อยในรายการหลายบรรทัด) */
  compact?: boolean;
  autoFocusAmount?: boolean;
};

/** ฟอร์มรายจ่ายที่ใช้ร่วมกันทั้งโหมดกรอกเอง, ตรวจผลสแกนสลิป และหน้าแก้ไข */
export function TransactionForm({
  value,
  onChange,
  categories,
  compact = false,
  autoFocusAmount = false,
}: TransactionFormProps) {
  return (
    <View style={styles.root}>
      <View>
        <FieldLabel>ยอดเงิน</FieldLabel>
        <View style={[styles.amountBox, compact && styles.amountBoxCompact]}>
          <Text style={[styles.currency, compact && styles.currencyCompact]}>฿</Text>
          <TextInput
            accessibilityLabel="ยอดเงิน หน่วยบาท"
            value={value.amountText}
            onChangeText={(text) => onChange({ ...value, amountText: sanitizeAmountInput(text) })}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0"
            placeholderTextColor={colors.faint}
            autoFocus={autoFocusAmount}
            maxLength={12}
            selectTextOnFocus
            style={[styles.amountInput, compact && styles.amountInputCompact]}
          />
        </View>
      </View>

      <View>
        <FieldLabel>หมวดหมู่</FieldLabel>
        <CategoryPicker
          categories={categories}
          selectedId={value.categoryId}
          onSelect={(id) => onChange({ ...value, categoryId: id })}
        />
      </View>

      <View>
        <FieldLabel>วันที่</FieldLabel>
        <DateField value={value.date} onChange={(date) => onChange({ ...value, date })} />
      </View>

      <View>
        <FieldLabel>โน้ต (ไม่ใส่ก็ได้)</FieldLabel>
        <TextInput
          accessibilityLabel="โน้ต"
          value={value.note}
          onChangeText={(note) => onChange({ ...value, note })}
          placeholder="เช่น ข้าวกลางวัน"
          placeholderTextColor={colors.faint}
          maxLength={80}
          returnKeyType="done"
          style={styles.noteInput}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
    minHeight: 84,
  },
  amountBoxCompact: { minHeight: 56, borderRadius: radius.md },
  currency: { ...font.display, color: colors.muted, marginRight: space.sm },
  currencyCompact: { ...font.title },
  amountInput: {
    flex: 1,
    fontSize: 40,
    fontWeight: '700',
    color: colors.ink,
    paddingVertical: space.sm,
    fontVariant: ['tabular-nums'],
  },
  amountInputCompact: { fontSize: 24 },
  noteInput: {
    ...font.body,
    minHeight: 52,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
    color: colors.ink,
  },
});

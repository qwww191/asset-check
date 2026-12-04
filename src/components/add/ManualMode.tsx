import type { ReactNode } from 'react';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '@/components/Screen';
import { TransactionForm, emptyForm, validateForm } from '@/components/TransactionForm';
import type { FormValue } from '@/components/TransactionForm';
import { Button, Notice } from '@/components/ui';
import { addTransaction } from '@/db/queries';
import type { Category } from '@/db/types';
import { errorMessage } from '@/lib/errors';
import { formatBaht } from '@/lib/money';

type ManualModeProps = {
  categories: Category[];
  /** ส่วนหัวที่ใช้ร่วมกันทุกโหมด (แถบเลือกโหมดและข้อความแจ้งผล) */
  top: ReactNode;
  onSaved: (message: string) => void;
};

/** โหมดกรอกเอง: ยอดเงิน หมวดหมู่ วันที่ โน้ต แล้วกดบันทึกที่ปุ่มล่างจอ */
export function ManualMode({ categories, top, onSaved }: ManualModeProps) {
  const db = useSQLiteContext();
  const [form, setForm] = useState<FormValue>(() => emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const result = validateForm(form);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addTransaction(db, { ...result.data, source: 'manual' });
      Keyboard.dismiss();
      // เก็บหมวดหมู่และวันที่เดิมไว้ เผื่อจดต่อเนื่องหลายรายการ
      setForm({ ...emptyForm(), categoryId: form.categoryId, date: form.date });
      const category = categories.find((item) => item.id === result.data.categoryId);
      onSaved(`บันทึกแล้ว ${formatBaht(result.data.amount)}${category ? ` หมวด${category.name}` : ''}`);
    } catch (e) {
      setError(errorMessage(e, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="เพิ่มรายจ่าย"
      footer={
        <Button
          label="บันทึกรายจ่าย"
          icon="checkmark"
          loading={saving}
          onPress={() => {
            void save();
          }}
        />
      }>
      {top}
      {error !== null ? <Notice tone="error" message={error} /> : null}
      <TransactionForm
        value={form}
        onChange={(next) => {
          setForm(next);
          if (error !== null) setError(null);
        }}
        categories={categories}
      />
    </Screen>
  );
}

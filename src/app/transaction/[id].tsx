import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '@/components/Screen';
import { TransactionForm, emptyForm, formFromValues, validateForm } from '@/components/TransactionForm';
import type { FormValue } from '@/components/TransactionForm';
import { Button, EmptyState, Notice } from '@/components/ui';
import { deleteTransaction, getCategories, getTransaction, updateTransaction } from '@/db/queries';
import type { Category } from '@/db/types';
import { errorMessage } from '@/lib/errors';
import { colors, space } from '@/lib/theme';

type LoadState = 'loading' | 'ready' | 'missing';

/** หน้าแก้ไขรายการ: เปิดจากการแตะรายการในหน้าแรกหรือหน้าประวัติ */
export default function EditTransactionScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(String(params.id ?? ''));
  const db = useSQLiteContext();
  const router = useRouter();

  const [state, setState] = useState<LoadState>('loading');
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormValue>(() => emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!Number.isInteger(id) || id <= 0) {
      setState('missing');
      return undefined;
    }
    Promise.all([getTransaction(db, id), getCategories(db)])
      .then(([transaction, nextCategories]) => {
        if (!alive) return;
        setCategories(nextCategories);
        if (transaction === null) {
          setState('missing');
          return;
        }
        setForm(
          formFromValues({
            amount: transaction.amount,
            categoryId: transaction.category_id,
            note: transaction.note,
            date: transaction.date,
          })
        );
        setState('ready');
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(errorMessage(e, 'โหลดรายการไม่สำเร็จ'));
        setState('missing');
      });
    return () => {
      alive = false;
    };
  }, [db, id]);

  const save = async () => {
    const result = validateForm(form);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateTransaction(db, id, result.data);
      Keyboard.dismiss();
      router.back();
    } catch (e) {
      setError(errorMessage(e, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'));
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('ลบรายการนี้ไหม', 'ลบแล้วกู้คืนไม่ได้', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบรายการ',
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          deleteTransaction(db, id)
            .then(() => router.back())
            .catch((e: unknown) => {
              setError(errorMessage(e, 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง'));
              setBusy(false);
            });
        },
      },
    ]);
  };

  return (
    <Screen
      title="แก้ไขรายการ"
      onBack={() => router.back()}
      padBottomInset
      footer={
        state === 'ready' ? (
          <>
            <Button
              label="บันทึกการแก้ไข"
              icon="checkmark"
              loading={busy}
              onPress={() => {
                void save();
              }}
            />
            <Button
              label="ลบรายการนี้"
              icon="trash-outline"
              variant="danger"
              compact
              disabled={busy}
              onPress={confirmDelete}
            />
          </>
        ) : undefined
      }>
      {error !== null ? <Notice tone="error" message={error} /> : null}

      {state === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}

      {state === 'missing' ? (
        <EmptyState
          icon="alert-circle"
          title="ไม่พบรายการนี้"
          message="รายการอาจถูกลบไปแล้ว"
          actionLabel="กลับ"
          onAction={() => router.back()}
        />
      ) : null}

      {state === 'ready' ? (
        <TransactionForm
          value={form}
          onChange={(next) => {
            setForm(next);
            if (error !== null) setError(null);
          }}
          categories={categories}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: space.xxl * 2, alignItems: 'center' },
});

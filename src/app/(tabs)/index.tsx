import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { BudgetCard } from '@/components/BudgetCard';
import { CategoryChart } from '@/components/CategoryChart';
import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Card, EmptyState, Notice, SectionTitle } from '@/components/ui';
import { getDashboard } from '@/db/queries';
import type { DashboardData } from '@/db/types';
import { currentMonthKey, formatThaiDate, todayISO } from '@/lib/date';
import { errorMessage } from '@/lib/errors';
import { colors, font, space } from '@/lib/theme';

/** หน้าแรก: ยอดจ่ายเดือนนี้เทียบงบ, สัดส่วนตามหมวดหมู่ และรายการล่าสุด 5 รายการ */
export default function DashboardScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // โหลดใหม่ทุกครั้งที่กลับมาหน้านี้ เพื่อให้เห็นรายการที่เพิ่งเพิ่มจากแท็บอื่น
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getDashboard(db, currentMonthKey())
        .then((next) => {
          if (!alive) return;
          setData(next);
          setError(null);
        })
        .catch((e: unknown) => {
          if (alive) setError(errorMessage(e, 'โหลดข้อมูลไม่สำเร็จ ปิดแล้วเปิดแอปใหม่อีกครั้ง'));
        });
      return () => {
        alive = false;
      };
    }, [db])
  );

  return (
    <Screen title="จดรายจ่าย" subtitle={formatThaiDate(todayISO(), { weekday: true })}>
      {error !== null ? <Notice tone="error" message={error} /> : null}

      {data === null ? (
        error === null ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null
      ) : (
        <>
          <BudgetCard
            month={data.month}
            total={data.total}
            budget={data.budget}
            onSetBudget={() => router.navigate('/settings')}
          />

          {data.byCategory.length > 0 ? (
            <CategoryChart data={data.byCategory} total={data.total} />
          ) : (
            <Card>
              <EmptyState
                icon="pie-chart"
                title="เดือนนี้ยังไม่มีรายจ่าย"
                message="เพิ่มรายการแรกแล้วกราฟสรุปตามหมวดหมู่จะขึ้นที่นี่"
                actionLabel="เพิ่มรายจ่าย"
                onAction={() => router.navigate('/add')}
              />
            </Card>
          )}

          <Card>
            <SectionTitle
              title="รายการล่าสุด"
              right={
                data.recent.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="ดูประวัติทั้งหมด"
                    hitSlop={10}
                    onPress={() => router.navigate('/history')}
                    style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                    <Text style={styles.linkLabel}>ดูทั้งหมด</Text>
                  </Pressable>
                ) : null
              }
            />
            {data.recent.length > 0 ? (
              data.recent.map((item, index) => (
                <View key={item.id} style={index > 0 ? styles.divider : undefined}>
                  <TransactionRow item={item} onPress={() => router.push(`/transaction/${item.id}`)} />
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>ยังไม่มีรายการ เริ่มจดได้ที่แท็บ "เพิ่ม"</Text>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: space.xxl * 2, alignItems: 'center' },
  link: { minHeight: 32, justifyContent: 'center' },
  linkLabel: { ...font.bodyStrong, color: colors.primary },
  pressed: { opacity: 0.6 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  emptyText: { ...font.body, color: colors.muted, paddingVertical: space.md },
});

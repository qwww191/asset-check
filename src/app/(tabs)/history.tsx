import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '@/components/Screen';
import { TransactionRow } from '@/components/TransactionRow';
import { Button, Chip, EmptyState, IconButton, Notice } from '@/components/ui';
import { deleteTransaction, getCategories, listTransactions } from '@/db/queries';
import type { Category, TransactionRow as TransactionRowData } from '@/db/types';
import { exportCsv } from '@/lib/csv';
import { currentMonthKey, formatRelativeDay, formatThaiMonth, shiftMonth, todayISO } from '@/lib/date';
import { errorMessage } from '@/lib/errors';
import { formatBaht } from '@/lib/money';
import { colors, font, radius, space } from '@/lib/theme';

type ListItem =
  | { kind: 'header'; key: string; date: string; total: number }
  | { kind: 'row'; key: string; row: TransactionRowData };

/** หน้าประวัติ: กรองตามเดือนและหมวดหมู่ แตะรายการเพื่อแก้ไข กดค้างเพื่อลบ และส่งออกเป็น CSV */
export default function HistoryScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  /** null = ดูทุกเดือน */
  const [month, setMonth] = useState<string | null>(() => currentMonthKey());
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rows, setRows] = useState<TransactionRowData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getCategories(db), listTransactions(db, { month, categoryId })])
        .then(([nextCategories, nextRows]) => {
          if (!alive) return;
          setCategories(nextCategories);
          setRows(nextRows);
          setError(null);
        })
        .catch((e: unknown) => {
          if (alive) setError(errorMessage(e, 'โหลดประวัติไม่สำเร็จ'));
        });
      return () => {
        alive = false;
      };
      // reloadToken เปลี่ยนเมื่อมีการลบรายการ เพื่อสั่งให้โหลดใหม่
    }, [db, month, categoryId, reloadToken])
  );

  const total = useMemo(() => (rows ?? []).reduce((sum, row) => sum + row.amount, 0), [rows]);

  // จัดกลุ่มตามวัน: แทรกแถวหัวข้อวัน (พร้อมยอดรวมของวัน) ไว้หน้ารายการของวันนั้น
  const listItems = useMemo<ListItem[]>(() => {
    const result: ListItem[] = [];
    const dayTotals = new Map<string, number>();
    for (const row of rows ?? []) {
      dayTotals.set(row.date, (dayTotals.get(row.date) ?? 0) + row.amount);
    }
    let lastDate = '';
    for (const row of rows ?? []) {
      if (row.date !== lastDate) {
        lastDate = row.date;
        result.push({ kind: 'header', key: `h-${row.date}`, date: row.date, total: dayTotals.get(row.date) ?? 0 });
      }
      result.push({ kind: 'row', key: `r-${row.id}`, row });
    }
    return result;
  }, [rows]);

  const confirmDelete = (row: TransactionRowData) => {
    const title = row.note !== '' ? row.note : row.category_name;
    Alert.alert('ลบรายการนี้ไหม', `${title} ${formatBaht(row.amount)}`, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบรายการ',
        style: 'destructive',
        onPress: () => {
          deleteTransaction(db, row.id)
            .then(() => setReloadToken((token) => token + 1))
            .catch((e: unknown) => setError(errorMessage(e, 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง')));
        },
      },
    ]);
  };

  const runExport = async (scope: 'filtered' | 'all') => {
    setExporting(true);
    try {
      const data = scope === 'filtered' ? (rows ?? []) : await listTransactions(db, { month: null, categoryId: null });
      if (data.length === 0) {
        Alert.alert('ยังไม่มีรายการให้ส่งออก', 'เพิ่มรายจ่ายก่อน หรือเปลี่ยนตัวกรองแล้วลองใหม่');
        return;
      }
      const fileName = scope === 'all' ? `expenses_all_${todayISO()}.csv` : `expenses_${month ?? 'all-months'}.csv`;
      await exportCsv(data, fileName);
    } catch (e) {
      Alert.alert('ส่งออกไม่สำเร็จ', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const askExport = () => {
    Alert.alert(
      'ส่งออกเป็นไฟล์ CSV',
      'เลือกข้อมูลที่จะส่งออก จากนั้นเลือกแชร์หรือบันทึกลงเครื่องได้จากหน้าต่างของระบบ',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ทั้งหมดทุกเดือน',
          onPress: () => {
            void runExport('all');
          },
        },
        {
          text: `ที่กรองอยู่ (${rows?.length ?? 0})`,
          onPress: () => {
            void runExport('filtered');
          },
        },
      ]
    );
  };

  const header = (
    <View style={styles.filters}>
      {error !== null ? <Notice tone="error" message={error} /> : null}

      <View style={styles.monthRow}>
        <IconButton
          icon="chevron-back"
          label="เดือนก่อนหน้า"
          disabled={month === null}
          onPress={() => {
            if (month !== null) setMonth(shiftMonth(month, -1));
          }}
        />
        <Text style={styles.monthLabel} accessibilityLiveRegion="polite">
          {month !== null ? formatThaiMonth(month) : 'ทุกเดือน'}
        </Text>
        <IconButton
          icon="chevron-forward"
          label="เดือนถัดไป"
          disabled={month === null}
          onPress={() => {
            if (month !== null) setMonth(shiftMonth(month, 1));
          }}
        />
        <Chip
          label="ทุกเดือน"
          selected={month === null}
          onPress={() => setMonth(month === null ? currentMonthKey() : null)}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChips}>
        <Chip label="ทุกหมวด" selected={categoryId === null} onPress={() => setCategoryId(null)} />
        {categories.map((category) => (
          <Chip
            key={category.id}
            label={category.name}
            accent={category.color}
            selected={categoryId === category.id}
            onPress={() => setCategoryId(categoryId === category.id ? null : category.id)}
          />
        ))}
      </ScrollView>

      {rows !== null && rows.length > 0 ? (
        <Text style={styles.summary}>
          {rows.length} รายการ รวม {formatBaht(total)}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Screen
      title="ประวัติ"
      scroll={false}
      right={
        <Button
          label="CSV"
          icon="download-outline"
          variant="secondary"
          compact
          loading={exporting}
          onPress={askExport}
        />
      }>
      <FlatList
        data={listItems}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          rows === null ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <EmptyState
              icon="receipt"
              title="ไม่พบรายการ"
              message="ลองเปลี่ยนเดือนหรือหมวดหมู่ หรือเพิ่มรายจ่ายใหม่"
              actionLabel="เพิ่มรายจ่าย"
              onAction={() => router.navigate('/add')}
            />
          )
        }
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <View style={styles.dayHeader}>
                <Text style={styles.dayLabel}>{formatRelativeDay(item.date)}</Text>
                <Text style={styles.dayTotal}>{formatBaht(item.total)}</Text>
              </View>
            );
          }
          return (
            <View style={styles.rowCard}>
              <TransactionRow
                item={item.row}
                showDate={false}
                onPress={() => router.push(`/transaction/${item.row.id}`)}
                onLongPress={() => confirmDelete(item.row)}
              />
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  filters: { gap: space.md, paddingBottom: space.sm },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  monthLabel: { ...font.heading, color: colors.ink, flex: 1, textAlign: 'center' },
  categoryChips: { gap: space.sm, paddingRight: space.lg },
  summary: { ...font.body, color: colors.inkSoft, fontVariant: ['tabular-nums'] },
  loading: { paddingVertical: space.xxl * 2, alignItems: 'center' },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  dayLabel: { ...font.caption, color: colors.muted },
  dayTotal: { ...font.caption, color: colors.muted, fontVariant: ['tabular-nums'] },
  rowCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    marginBottom: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
});

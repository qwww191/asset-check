import type { SQLiteDatabase } from 'expo-sqlite';

import { monthRange } from '@/lib/date';
import { DEFAULT_BUDGET_KEY, FALLBACK_CATEGORY_NAME } from './schema';
import type {
  Category,
  CategoryTotal,
  DashboardData,
  NewTransaction,
  TransactionFilter,
  TransactionRow,
} from './types';

const TRANSACTION_SELECT = `
SELECT t.id, t.amount, t.category_id, t.note, t.date, t.source, t.created_at,
       c.name AS category_name, c.icon AS category_icon, c.color AS category_color
FROM transactions t
JOIN categories c ON c.id = t.category_id
`;

/* ---------- หมวดหมู่ ---------- */

export async function getCategories(db: SQLiteDatabase): Promise<Category[]> {
  return db.getAllAsync<Category>(
    'SELECT id, name, icon, color, is_default, sort_order FROM categories ORDER BY sort_order ASC, id ASC'
  );
}

export async function addCategory(
  db: SQLiteDatabase,
  input: { name: string; icon: string; color: string }
): Promise<number> {
  const name = input.name.trim();
  if (name === '') throw new Error('กรอกชื่อหมวดหมู่ก่อน');
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]);
  if (existing) throw new Error(`มีหมวดหมู่ "${name}" อยู่แล้ว`);

  const last = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM categories'
  );
  const result = await db.runAsync(
    'INSERT INTO categories (name, icon, color, is_default, sort_order) VALUES (?, ?, ?, 0, ?)',
    [name, input.icon, input.color, (last?.max_order ?? 0) + 1]
  );
  return result.lastInsertRowId;
}

/**
 * ลบหมวดหมู่ รายการที่เคยอยู่ในหมวดนี้จะถูกย้ายไปหมวด "อื่นๆ"
 * คืนจำนวนรายการที่ถูกย้าย
 */
export async function deleteCategory(db: SQLiteDatabase, categoryId: number): Promise<number> {
  const fallback = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories WHERE name = ?', [
    FALLBACK_CATEGORY_NAME,
  ]);
  if (!fallback) throw new Error(`ไม่พบหมวด "${FALLBACK_CATEGORY_NAME}" สำหรับรับรายการที่ย้ายมา`);
  if (fallback.id === categoryId) throw new Error(`ลบหมวด "${FALLBACK_CATEGORY_NAME}" ไม่ได้`);

  let moved = 0;
  await db.withTransactionAsync(async () => {
    const update = await db.runAsync('UPDATE transactions SET category_id = ? WHERE category_id = ?', [
      fallback.id,
      categoryId,
    ]);
    moved = update.changes;
    await db.runAsync('DELETE FROM categories WHERE id = ?', [categoryId]);
  });
  return moved;
}

export async function countTransactionsInCategory(db: SQLiteDatabase, categoryId: number): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?', [
    categoryId,
  ]);
  return row?.n ?? 0;
}

/* ---------- รายการรายจ่าย ---------- */

export async function addTransaction(db: SQLiteDatabase, input: NewTransaction): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO transactions (amount, category_id, note, date, source) VALUES (?, ?, ?, ?, ?)',
    [input.amount, input.categoryId, input.note.trim(), input.date, input.source]
  );
  return result.lastInsertRowId;
}

/** บันทึกหลายรายการในทรานแซกชันเดียว (สำเร็จทั้งหมดหรือไม่บันทึกเลย) */
export async function addTransactions(db: SQLiteDatabase, inputs: NewTransaction[]): Promise<void> {
  if (inputs.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const input of inputs) {
      await db.runAsync('INSERT INTO transactions (amount, category_id, note, date, source) VALUES (?, ?, ?, ?, ?)', [
        input.amount,
        input.categoryId,
        input.note.trim(),
        input.date,
        input.source,
      ]);
    }
  });
}

export async function updateTransaction(
  db: SQLiteDatabase,
  id: number,
  input: { amount: number; categoryId: number; note: string; date: string }
): Promise<void> {
  await db.runAsync('UPDATE transactions SET amount = ?, category_id = ?, note = ?, date = ? WHERE id = ?', [
    input.amount,
    input.categoryId,
    input.note.trim(),
    input.date,
    id,
  ]);
}

export async function deleteTransaction(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
}

export async function getTransaction(db: SQLiteDatabase, id: number): Promise<TransactionRow | null> {
  return db.getFirstAsync<TransactionRow>(`${TRANSACTION_SELECT} WHERE t.id = ?`, [id]);
}

export async function listTransactions(db: SQLiteDatabase, filter: TransactionFilter): Promise<TransactionRow[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (filter.month !== null) {
    const range = monthRange(filter.month);
    where.push('t.date >= ? AND t.date < ?');
    params.push(range.start, range.endExclusive);
  }
  if (filter.categoryId !== null) {
    where.push('t.category_id = ?');
    params.push(filter.categoryId);
  }

  let sql = TRANSACTION_SELECT;
  if (where.length > 0) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' ORDER BY t.date DESC, t.id DESC';
  if (filter.limit !== undefined) {
    sql += ' LIMIT ?';
    params.push(filter.limit);
  }
  return db.getAllAsync<TransactionRow>(sql, params);
}

/* ---------- สรุปยอด ---------- */

export async function getMonthTotal(db: SQLiteDatabase, month: string): Promise<number> {
  const range = monthRange(month);
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT ROUND(SUM(amount), 2) AS total FROM transactions WHERE date >= ? AND date < ?',
    [range.start, range.endExclusive]
  );
  return row?.total ?? 0;
}

export async function getCategoryTotals(db: SQLiteDatabase, month: string): Promise<CategoryTotal[]> {
  const range = monthRange(month);
  return db.getAllAsync<CategoryTotal>(
    `SELECT c.id AS category_id, c.name AS name, c.icon AS icon, c.color AS color,
            ROUND(SUM(t.amount), 2) AS total, COUNT(t.id) AS count
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE t.date >= ? AND t.date < ?
     GROUP BY c.id
     ORDER BY total DESC, c.sort_order ASC`,
    [range.start, range.endExclusive]
  );
}

export async function getDashboard(db: SQLiteDatabase, month: string): Promise<DashboardData> {
  const [total, budget, byCategory, recent] = await Promise.all([
    getMonthTotal(db, month),
    getBudget(db, month),
    getCategoryTotals(db, month),
    listTransactions(db, { month: null, categoryId: null, limit: 5 }),
  ]);
  return { month, total, budget, byCategory, recent };
}

/* ---------- งบประมาณ ---------- */

/** งบของเดือนที่ระบุ ถ้าไม่ได้ตั้งเฉพาะเดือนจะใช้งบรายเดือนค่าเริ่มต้น คืน null เมื่อยังไม่ตั้งงบ */
export async function getBudget(db: SQLiteDatabase, month: string): Promise<number | null> {
  const specific = await db.getFirstAsync<{ amount: number }>('SELECT amount FROM budgets WHERE month = ?', [month]);
  if (specific) return specific.amount;
  return getDefaultBudget(db);
}

export async function getDefaultBudget(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ amount: number }>('SELECT amount FROM budgets WHERE month = ?', [
    DEFAULT_BUDGET_KEY,
  ]);
  return row ? row.amount : null;
}

/** ตั้งงบรายเดือน (ใช้กับทุกเดือน) ส่ง null เพื่อยกเลิกงบ */
export async function setDefaultBudget(db: SQLiteDatabase, amount: number | null): Promise<void> {
  if (amount === null) {
    await db.runAsync('DELETE FROM budgets WHERE month = ?', [DEFAULT_BUDGET_KEY]);
    return;
  }
  await db.runAsync(
    `INSERT INTO budgets (month, amount, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(month) DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`,
    [DEFAULT_BUDGET_KEY, amount]
  );
}

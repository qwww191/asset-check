import type { SQLiteDatabase } from 'expo-sqlite';

import { CATEGORY_COLORS, NEUTRAL_CATEGORY_COLOR } from '@/lib/theme';

export const DATABASE_NAME = 'expenses.db';

const DATABASE_VERSION = 1;

/** หมวดสำรอง: ลบไม่ได้ และรับรายการของหมวดที่ถูกลบ */
export const FALLBACK_CATEGORY_NAME = 'อื่นๆ';

/** คีย์พิเศษในตาราง budgets ที่หมายถึง "งบของทุกเดือน" */
export const DEFAULT_BUDGET_KEY = 'default';

const DEFAULT_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: 'อาหาร', icon: 'restaurant', color: CATEGORY_COLORS[0] ?? NEUTRAL_CATEGORY_COLOR },
  { name: 'เดินทาง', icon: 'bus', color: CATEGORY_COLORS[1] ?? NEUTRAL_CATEGORY_COLOR },
  { name: 'บิลรายเดือน', icon: 'receipt', color: CATEGORY_COLORS[2] ?? NEUTRAL_CATEGORY_COLOR },
  { name: 'ช้อปปิ้ง', icon: 'bag-handle', color: CATEGORY_COLORS[3] ?? NEUTRAL_CATEGORY_COLOR },
  { name: 'งานอดิเรก', icon: 'game-controller', color: CATEGORY_COLORS[4] ?? NEUTRAL_CATEGORY_COLOR },
  { name: FALLBACK_CATEGORY_NAME, icon: 'pricetag', color: NEUTRAL_CATEGORY_COLOR },
];

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  amount REAL NOT NULL CHECK (amount > 0),
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  note TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);

CREATE TABLE IF NOT EXISTS budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL UNIQUE,
  amount REAL NOT NULL CHECK (amount >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/**
 * เรียกครั้งเดียวตอนเปิดแอป (ผ่าน SQLiteProvider onInit)
 * สร้างตารางและหมวดหมู่เริ่มต้นเมื่อเปิดครั้งแรก แล้วจำเวอร์ชันไว้ใน PRAGMA user_version
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion >= DATABASE_VERSION) return;

  if (currentVersion < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(CREATE_TABLES_SQL);
      for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
        const category = DEFAULT_CATEGORIES[i];
        if (!category) continue;
        await db.runAsync(
          'INSERT OR IGNORE INTO categories (name, icon, color, is_default, sort_order) VALUES (?, ?, ?, 1, ?)',
          [category.name, category.icon, category.color, i]
        );
      }
    });
  }

  // เพิ่มขั้นตอนอัปเกรดของเวอร์ชันถัดไปตรงนี้ เช่น if (currentVersion < 2) { ... }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

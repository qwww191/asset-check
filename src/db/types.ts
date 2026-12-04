export type Category = {
  id: number;
  name: string;
  icon: string;
  color: string;
  is_default: number;
  sort_order: number;
};

/** ที่มาของรายการ: กรอกเอง / สแกนสลิป / พิมพ์ภาษาคน */
export type TransactionSource = 'manual' | 'slip' | 'text';

export type TransactionRow = {
  id: number;
  amount: number;
  category_id: number;
  note: string;
  date: string;
  source: string;
  created_at: string;
  category_name: string;
  category_icon: string;
  category_color: string;
};

export type NewTransaction = {
  amount: number;
  categoryId: number;
  note: string;
  date: string;
  source: TransactionSource;
};

export type CategoryTotal = {
  category_id: number;
  name: string;
  icon: string;
  color: string;
  total: number;
  count: number;
};

export type TransactionFilter = {
  /** YYYY-MM หรือ null = ทุกเดือน */
  month: string | null;
  /** null = ทุกหมวดหมู่ */
  categoryId: number | null;
  limit?: number;
};

export type DashboardData = {
  month: string;
  total: number;
  budget: number | null;
  byCategory: CategoryTotal[];
  recent: TransactionRow[];
};

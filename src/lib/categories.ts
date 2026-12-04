import { FALLBACK_CATEGORY_NAME } from '@/db/schema';
import type { Category } from '@/db/types';

/**
 * จับคู่ชื่อหมวดที่ AI ตอบมากับหมวดหมู่ในเครื่อง
 * ถ้าชื่อไม่ตรงกับหมวดใดเลย ใช้หมวด "อื่นๆ" (หรือหมวดแรกถ้าไม่มี)
 */
export function matchCategory(categories: Category[], name: string): Category | null {
  const wanted = name.trim();
  const exact = categories.find((category) => category.name === wanted);
  if (exact) return exact;
  const fallback = categories.find((category) => category.name === FALLBACK_CATEGORY_NAME);
  return fallback ?? categories[0] ?? null;
}

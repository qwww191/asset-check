import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { TransactionRow } from '@/db/types';

const SOURCE_LABELS: Record<string, string> = {
  manual: 'กรอกเอง',
  slip: 'สแกนสลิป',
  text: 'พิมพ์ภาษาคน',
};

function escapeCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** สร้างเนื้อหา CSV (มี BOM นำหน้า เพื่อให้ Excel อ่านภาษาไทยถูกต้อง) */
export function buildCsv(rows: TransactionRow[]): string {
  const lines: string[] = [['วันที่', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'โน้ต', 'ที่มา'].join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.date,
        escapeCell(row.category_name),
        row.amount.toFixed(2),
        escapeCell(row.note),
        escapeCell(SOURCE_LABELS[row.source] ?? row.source),
      ].join(',')
    );
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}

/**
 * เขียนไฟล์ CSV ลงโฟลเดอร์ cache ของแอป แล้วเปิดหน้าต่างแชร์ของระบบ
 * (จากหน้าต่างนั้นผู้ใช้เลือกส่งต่อ หรือบันทึกลงเครื่อง/ไดรฟ์ได้)
 * คืน uri ของไฟล์ที่สร้าง
 */
export async function exportCsv(rows: TransactionRow[], fileName: string): Promise<string> {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(buildCsv(rows));

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('เครื่องนี้เปิดหน้าต่างแชร์ไม่ได้');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'ส่งออกรายจ่าย (CSV)',
    UTI: 'public.comma-separated-values-text',
  });
  return file.uri;
}

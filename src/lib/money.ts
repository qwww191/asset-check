/** แสดงจำนวนเงินเป็นบาท เช่น ฿1,234.50 (ไม่พึ่ง Intl เพื่อให้ผลเหมือนกันทุกเครื่อง) */
export function formatBaht(value: number, options: { alwaysDecimals?: boolean } = {}): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(Math.abs(safe) * 100) / 100;
  const parts = rounded.toFixed(2).split('.');
  const intPart = parts[0] ?? '0';
  const decPart = parts[1] ?? '00';
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const showDecimals = options.alwaysDecimals === true || decPart !== '00';
  const sign = safe < 0 && rounded > 0 ? '-' : '';
  return `${sign}฿${grouped}${showDecimals ? `.${decPart}` : ''}`;
}

/** กรองสิ่งที่พิมพ์ในช่องยอดเงิน: เหลือแค่ตัวเลขกับจุดทศนิยมหนึ่งจุด ทศนิยมไม่เกิน 2 ตำแหน่ง */
export function sanitizeAmountInput(text: string): string {
  const cleaned = text.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) {
    return trimLeadingZeros(cleaned).slice(0, 9);
  }
  const intPart = trimLeadingZeros(cleaned.slice(0, firstDot)).slice(0, 9);
  const decPart = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, '')
    .slice(0, 2);
  return `${intPart === '' ? '0' : intPart}.${decPart}`;
}

function trimLeadingZeros(digits: string): string {
  const trimmed = digits.replace(/^0+(?=\d)/, '');
  return trimmed;
}

/** แปลงข้อความเป็นจำนวนเงิน คืน null ถ้าไม่ใช่ตัวเลขที่มากกว่า 0 */
export function parseAmount(text: string): number | null {
  const normalized = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

/** แปลงตัวเลขกลับเป็นข้อความสำหรับใส่ในช่องกรอก เช่น 65 -> "65", 20.5 -> "20.5" */
export function amountToInput(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return String(Math.round(value * 100) / 100);
}

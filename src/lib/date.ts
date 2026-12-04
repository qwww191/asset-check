/**
 * ตัวช่วยเรื่องวันที่ ทุกค่าที่เก็บลงฐานข้อมูลเป็นข้อความ YYYY-MM-DD (ค.ศ.) ตามเวลาท้องถิ่นของเครื่อง
 * ส่วนที่แสดงผลให้ผู้ใช้จะเป็นภาษาไทยและปี พ.ศ.
 */
const TH_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const TH_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const TH_WEEKDAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** แปลง YYYY-MM-DD เป็น Date (เที่ยงวัน เพื่อเลี่ยงปัญหาเขตเวลา) คืน null ถ้ารูปแบบหรือวันที่ไม่ถูกต้อง */
export function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isValidISODate(iso: string): boolean {
  return parseISODate(iso) !== null;
}

export function shiftDay(iso: string, deltaDays: number): string {
  const date = parseISODate(iso) ?? new Date();
  date.setDate(date.getDate() + deltaDays);
  return toISODate(date);
}

/** คีย์เดือนรูปแบบ YYYY-MM */
export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

export function currentMonthKey(): string {
  return monthKeyOf(todayISO());
}

function splitMonthKey(key: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

export function shiftMonth(key: string, delta: number): string {
  const { year, month } = splitMonthKey(key);
  const index = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  return `${nextYear}-${pad2(nextMonth)}`;
}

export function daysInMonth(key: string): number {
  const { year, month } = splitMonthKey(key);
  return new Date(year, month, 0).getDate();
}

/** ช่วงวันที่ของเดือน: start รวมอยู่ในช่วง, endExclusive ไม่รวม (คือวันแรกของเดือนถัดไป) */
export function monthRange(key: string): { start: string; endExclusive: string } {
  return { start: `${key}-01`, endExclusive: `${shiftMonth(key, 1)}-01` };
}

/** เช่น "ธันวาคม 2569" */
export function formatThaiMonth(key: string): string {
  const { year, month } = splitMonthKey(key);
  return `${TH_MONTHS[month - 1] ?? ''} ${year + 543}`;
}

/** เช่น "5 ธ.ค. 2569" หรือ "ศ. 5 ธ.ค. 2569" เมื่อขอชื่อวันด้วย */
export function formatThaiDate(iso: string, options: { weekday?: boolean } = {}): string {
  const date = parseISODate(iso);
  if (!date) return iso;
  const base = `${date.getDate()} ${TH_MONTHS_SHORT[date.getMonth()] ?? ''} ${date.getFullYear() + 543}`;
  if (options.weekday === true) {
    return `${TH_WEEKDAYS_SHORT[date.getDay()] ?? ''}. ${base}`;
  }
  return base;
}

/** "วันนี้" / "เมื่อวาน" หรือวันที่แบบไทย */
export function formatRelativeDay(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'วันนี้';
  if (iso === shiftDay(today, -1)) return 'เมื่อวาน';
  return formatThaiDate(iso, { weekday: true });
}

/**
 * ตารางปฏิทินของเดือน: แต่ละแถวมี 7 ช่อง (อาทิตย์-เสาร์)
 * ช่องที่ไม่มีวันจะเป็น null
 */
export function buildCalendar(key: string): (number | null)[][] {
  const { year, month } = splitMonthKey(key);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const total = daysInMonth(key);
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= total; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function isoFromParts(key: string, day: number): string {
  return `${key}-${pad2(day)}`;
}

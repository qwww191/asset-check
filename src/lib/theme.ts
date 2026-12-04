/**
 * โทนสีและขนาดตัวอักษรของแอป
 * - พื้นผิวโทนเย็นอมเขียว ตัวหนังสือเขียวเข้มเกือบดำ สีหลักคือเขียวธนบัตร 20 บาท
 * - สีสถานะ (เตือน/เกินงบ) สงวนไว้ใช้กับงบประมาณเท่านั้น ไม่ใช้เป็นสีหมวดหมู่
 */
export const colors = {
  bg: '#F3F5F4',
  card: '#FFFFFF',
  ink: '#17211F',
  inkSoft: '#3D4A47',
  muted: '#66736F',
  faint: '#98A39F',
  line: '#E1E6E4',
  track: '#E8ECEA',

  primary: '#0B6E5B',
  primaryPressed: '#095848',
  primarySoft: '#E2F0EC',
  onPrimary: '#FFFFFF',

  warn: '#FBB315',
  warnInk: '#8A5A00',
  warnSoft: '#FFF4D6',

  danger: '#DC3C3D',
  dangerInk: '#B3261E',
  dangerSoft: '#FDECEC',

  infoSoft: '#EAF1FB',
  infoInk: '#1B4F91',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

/** ระยะบรรทัดเผื่อสระบน-ล่างและวรรณยุกต์ของภาษาไทย (ประมาณ 1.45 เท่าของขนาดตัวอักษร) */
export const font = {
  display: { fontSize: 40, lineHeight: 54, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 23, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 23, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 20, fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: 17, fontWeight: '500' },
} as const;

/**
 * สีหมวดหมู่ เรียงลำดับตายตัว (ผ่านการตรวจการแยกสีสำหรับผู้มีภาวะตาบอดสีแล้ว)
 * สีเทาใช้กับหมวด "อื่นๆ" เท่านั้น
 */
export const CATEGORY_COLORS: readonly string[] = [
  '#257DE0',
  '#F47230',
  '#00B894',
  '#F2A600',
  '#EE7FAC',
  '#008A17',
  '#6A4CE2',
  '#EC4647',
];

export const NEUTRAL_CATEGORY_COLOR = '#8A9299';

/** ไอคอน (Ionicons) ที่ให้เลือกตอนเพิ่มหมวดหมู่ใหม่ */
export const CATEGORY_ICONS: readonly string[] = [
  'restaurant',
  'cafe',
  'fast-food',
  'bus',
  'car',
  'airplane',
  'receipt',
  'flash',
  'water',
  'wifi',
  'phone-portrait',
  'home',
  'bag-handle',
  'cart',
  'shirt',
  'game-controller',
  'film',
  'book',
  'musical-notes',
  'fitness',
  'medkit',
  'paw',
  'gift',
  'school',
  'heart',
  'pricetag',
];

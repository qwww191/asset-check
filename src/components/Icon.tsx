import Ionicons from '@expo/vector-icons/Ionicons';

import { colors } from '@/lib/theme';

type GlyphName = keyof typeof Ionicons.glyphMap;

type IconProps = {
  /** ชื่อไอคอนของ Ionicons เช่น "restaurant" ถ้าชื่อไม่มีอยู่จริงจะแสดงไอคอนป้ายราคาแทน */
  name: string;
  size?: number;
  color?: string;
};

const FALLBACK_ICON = 'pricetag';

/**
 * ตัวห่อ Ionicons ที่รับชื่อไอคอนเป็นข้อความธรรมดา
 * (ชื่อไอคอนของหมวดหมู่เก็บอยู่ในฐานข้อมูล จึงตรวจกับรายการไอคอนตอนรันแทน)
 */
export function Icon({ name, size = 20, color = colors.ink }: IconProps) {
  const exists = Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name);
  const glyph = (exists ? name : FALLBACK_ICON) as GlyphName;
  return <Ionicons name={glyph} size={size} color={color} />;
}

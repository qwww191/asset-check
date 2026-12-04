/** แปลงข้อผิดพลาดชนิดใดก็ได้เป็นข้อความที่แสดงให้ผู้ใช้อ่าน */
export function errorMessage(error: unknown, fallback = 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'): string {
  if (error instanceof Error && error.message !== '') return error.message;
  if (typeof error === 'string' && error !== '') return error;
  return fallback;
}

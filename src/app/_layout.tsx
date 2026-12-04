import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/schema';

/**
 * โครงนอกสุดของแอป: เปิดฐานข้อมูล SQLite (สร้างตารางและหมวดหมู่เริ่มต้นเมื่อเปิดครั้งแรก)
 * แล้วจึงแสดงหน้าจอ โดยทุกหน้าใช้หัวหน้าจอที่วาดเอง
 */
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="transaction/[id]" />
      </Stack>
    </SQLiteProvider>
  );
}

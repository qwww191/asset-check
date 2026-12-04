import { Tabs } from 'expo-router';

import { Icon } from '@/components/Icon';
import { colors } from '@/lib/theme';

/**
 * React Navigation ส่งสีของไอคอนแท็บมาเป็นชนิด ColorValue (กว้างกว่าข้อความ)
 * แต่ค่าที่เราตั้งไว้เป็นข้อความรหัสสีเสมอ จึงคัดเฉพาะข้อความส่งต่อให้ไอคอน
 */
function iconColor(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** แท็บล่าง 4 หน้า อยู่ในระยะนิ้วโป้ง: หน้าแรก / เพิ่ม / ประวัติ / ตั้งค่า */
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 12 },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'หน้าแรก',
          tabBarIcon: ({ color, size }) => <Icon name="home" color={iconColor(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'เพิ่ม',
          tabBarIcon: ({ color, size }) => <Icon name="add-circle" color={iconColor(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'ประวัติ',
          tabBarIcon: ({ color, size }) => <Icon name="time" color={iconColor(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'ตั้งค่า',
          tabBarIcon: ({ color, size }) => <Icon name="settings" color={iconColor(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}

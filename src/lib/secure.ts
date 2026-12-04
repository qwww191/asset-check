import * as SecureStore from 'expo-secure-store';

import { DEFAULT_MODEL } from './claude';

/** คีย์ของ SecureStore ใช้ได้เฉพาะตัวอักษร ตัวเลข จุด ขีด และขีดล่าง */
const API_KEY_ITEM = 'ANTHROPIC_API_KEY';
const MODEL_ITEM = 'ANTHROPIC_MODEL';

/** อ่าน API Key ที่ผู้ใช้กรอกไว้ (เก็บแบบเข้ารหัสในเครื่อง) คืน null ถ้ายังไม่ได้ตั้งค่า */
export async function getApiKey(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(API_KEY_ITEM);
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

export async function saveApiKey(key: string): Promise<void> {
  await SecureStore.setItemAsync(API_KEY_ITEM, key.trim());
}

export async function deleteApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(API_KEY_ITEM);
}

export async function getModel(): Promise<string> {
  const value = await SecureStore.getItemAsync(MODEL_ITEM);
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? DEFAULT_MODEL : trimmed;
}

/** บันทึกชื่อรุ่นโมเดล ถ้าเว้นว่างจะกลับไปใช้ค่าเริ่มต้น */
export async function saveModel(model: string): Promise<void> {
  const trimmed = model.trim();
  if (trimmed === '' || trimmed === DEFAULT_MODEL) {
    await SecureStore.deleteItemAsync(MODEL_ITEM);
    return;
  }
  await SecureStore.setItemAsync(MODEL_ITEM, trimmed);
}

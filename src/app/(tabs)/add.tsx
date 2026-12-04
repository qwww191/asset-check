import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { ManualMode } from '@/components/add/ManualMode';
import { SlipMode } from '@/components/add/SlipMode';
import { TextMode } from '@/components/add/TextMode';
import { Notice, Segmented } from '@/components/ui';
import { getCategories } from '@/db/queries';
import type { Category } from '@/db/types';
import { errorMessage } from '@/lib/errors';
import { getApiKey } from '@/lib/secure';
import { space } from '@/lib/theme';

type Mode = 'manual' | 'slip' | 'text';

const TOAST_DURATION_MS = 4000;

/** หน้าเพิ่มรายการ มี 3 โหมด: กรอกเอง / สแกนสลิป AI / พิมพ์ภาษาคน */
export default function AddScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('manual');
  const [categories, setCategories] = useState<Category[]>([]);
  const [apiReady, setApiReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // หมวดหมู่และ API Key อาจถูกแก้ที่หน้าตั้งค่า จึงอ่านใหม่ทุกครั้งที่กลับมาหน้านี้
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getCategories(db), getApiKey()])
        .then(([nextCategories, apiKey]) => {
          if (!alive) return;
          setCategories(nextCategories);
          setApiReady(apiKey !== null);
          setLoadError(null);
        })
        .catch((e: unknown) => {
          if (alive) setLoadError(errorMessage(e, 'โหลดหมวดหมู่ไม่สำเร็จ'));
        });
      return () => {
        alive = false;
      };
    }, [db])
  );

  useEffect(() => {
    if (toast === null) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const openSettings = () => router.navigate('/settings');

  const top = (
    <View style={styles.top}>
      <Segmented<Mode>
        options={[
          { key: 'manual', label: 'กรอกเอง' },
          { key: 'slip', label: 'สแกนสลิป' },
          { key: 'text', label: 'พิมพ์ภาษาคน' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {loadError !== null ? <Notice tone="error" message={loadError} /> : null}
      {toast !== null ? (
        <Notice
          tone="success"
          message={toast}
          actionLabel="ดูในประวัติ"
          onAction={() => router.navigate('/history')}
        />
      ) : null}
    </View>
  );

  if (mode === 'slip') {
    return (
      <SlipMode
        categories={categories}
        top={top}
        apiReady={apiReady}
        onOpenSettings={openSettings}
        onSaved={setToast}
      />
    );
  }
  if (mode === 'text') {
    return (
      <TextMode
        categories={categories}
        top={top}
        apiReady={apiReady}
        onOpenSettings={openSettings}
        onSaved={setToast}
      />
    );
  }
  return <ManualMode categories={categories} top={top} onSaved={setToast} />;
}

const styles = StyleSheet.create({
  top: { gap: space.md },
});

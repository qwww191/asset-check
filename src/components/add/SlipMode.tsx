import type { ReactNode } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Image, Keyboard, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '@/components/Screen';
import { TransactionForm, emptyForm, formFromValues, validateForm } from '@/components/TransactionForm';
import type { FormValue } from '@/components/TransactionForm';
import { Button, Card, EmptyState, Notice } from '@/components/ui';
import { addTransaction } from '@/db/queries';
import type { Category } from '@/db/types';
import { matchCategory } from '@/lib/categories';
import { extractSlip } from '@/lib/claude';
import { todayISO } from '@/lib/date';
import { errorMessage } from '@/lib/errors';
import { formatBaht } from '@/lib/money';
import { getApiKey, getModel } from '@/lib/secure';
import { colors, font, radius, space } from '@/lib/theme';

type SlipModeProps = {
  categories: Category[];
  top: ReactNode;
  /** มี API Key บันทึกไว้แล้วหรือยัง */
  apiReady: boolean;
  onOpenSettings: () => void;
  onSaved: (message: string) => void;
};

type Status = 'idle' | 'reading' | 'ready' | 'failed';

type PickedImage = { uri: string; base64: string };

/**
 * โหมดสแกนสลิป: เลือกรูปหรือถ่ายรูป -> ส่งรูปแบบ Base64 ให้ Claude อ่าน
 * -> เติมค่าลงฟอร์มให้ตรวจก่อน -> ผู้ใช้กดบันทึกเอง (ไม่มีการบันทึกอัตโนมัติ)
 */
export function SlipMode({ categories, top, apiReady, onOpenSettings, onSaved }: SlipModeProps) {
  const db = useSQLiteContext();
  const [image, setImage] = useState<PickedImage | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [form, setForm] = useState<FormValue>(() => emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const readSlip = async (base64: string) => {
    setStatus('reading');
    setError(null);
    try {
      const apiKey = await getApiKey();
      if (apiKey === null) {
        setStatus('failed');
        setError('ยังไม่ได้ใส่ API Key ใส่ได้ที่หน้าตั้งค่า');
        return;
      }
      const model = await getModel();
      const result = await extractSlip({
        apiKey,
        model,
        imageBase64: base64,
        categoryNames: categories.map((category) => category.name),
        today: todayISO(),
      });
      if (!result.found) {
        setForm(emptyForm());
        setStatus('failed');
        setError('อ่านยอดเงินจากรูปนี้ไม่ได้ ลองรูปที่ชัดกว่านี้ หรือกรอกเองในฟอร์มด้านล่าง');
        return;
      }
      const category = matchCategory(categories, result.categoryName);
      setForm(
        formFromValues({
          amount: result.amount,
          categoryId: category?.id ?? null,
          note: result.note,
          date: result.date,
        })
      );
      setStatus('ready');
    } catch (e) {
      setStatus('failed');
      setError(errorMessage(e, 'อ่านสลิปไม่สำเร็จ ลองใหม่อีกครั้ง'));
    }
  };

  const pickImage = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('ยังไม่ได้อนุญาตให้ใช้กล้อง เปิดสิทธิ์กล้องให้แอปนี้ในการตั้งค่าของเครื่องก่อน');
          return;
        }
      }
      // ตั้ง quality 0.5 เพื่อให้ไฟล์เล็กพอส่งผ่านเน็ตมือถือ แต่ตัวเลขในสลิปยังคมชัด
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.5, base64: true })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true });
      if (result.canceled) return;

      const asset = result.assets[0];
      const base64 = asset?.base64;
      if (asset === undefined || typeof base64 !== 'string' || base64 === '') {
        setError('อ่านไฟล์รูปไม่ได้ ลองเลือกรูปอื่น');
        return;
      }
      setImage({ uri: asset.uri, base64 });
      await readSlip(base64);
    } catch (e) {
      setError(errorMessage(e, 'เปิดรูปไม่สำเร็จ ลองใหม่อีกครั้ง'));
    }
  };

  const reset = () => {
    setImage(null);
    setStatus('idle');
    setForm(emptyForm());
    setError(null);
  };

  const save = async () => {
    const result = validateForm(form);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addTransaction(db, { ...result.data, source: 'slip' });
      Keyboard.dismiss();
      reset();
      onSaved(`บันทึกแล้ว ${formatBaht(result.data.amount)} จากสลิป`);
    } catch (e) {
      setError(errorMessage(e, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setSaving(false);
    }
  };

  const reading = status === 'reading';

  let footer: ReactNode;
  if (!apiReady) {
    footer = <Button label="ไปใส่ API Key ที่หน้าตั้งค่า" icon="key" onPress={onOpenSettings} />;
  } else if (image === null) {
    footer = (
      <>
        <Button
          label="ถ่ายรูปสลิป"
          icon="camera"
          onPress={() => {
            void pickImage('camera');
          }}
        />
        <Button
          label="เลือกรูปจากแกลเลอรี"
          icon="images"
          variant="secondary"
          onPress={() => {
            void pickImage('library');
          }}
        />
      </>
    );
  } else {
    footer = (
      <>
        <Button
          label="บันทึกรายจ่าย"
          icon="checkmark"
          loading={saving}
          disabled={reading}
          onPress={() => {
            void save();
          }}
        />
        <Button label="สแกนรูปใหม่" icon="refresh" variant="ghost" compact disabled={reading || saving} onPress={reset} />
      </>
    );
  }

  return (
    <Screen title="เพิ่มรายจ่าย" footer={footer}>
      {top}

      {!apiReady ? (
        <Notice
          tone="info"
          message="โหมดนี้ใช้ Claude อ่านสลิปให้ ต้องใส่ Anthropic API Key ของคุณก่อน (เก็บแบบเข้ารหัสในเครื่องนี้เท่านั้น)"
        />
      ) : null}

      {error !== null ? (
        <Notice
          tone="error"
          message={error}
          actionLabel={image !== null && status === 'failed' ? 'ลองอ่านรูปเดิมอีกครั้ง' : undefined}
          onAction={
            image !== null && status === 'failed'
              ? () => {
                  void readSlip(image.base64);
                }
              : undefined
          }
        />
      ) : null}

      {apiReady && image === null ? (
        <EmptyState
          icon="scan"
          title="สแกนสลิปโอนเงิน"
          message="ถ่ายรูปหรือเลือกรูปสลิปธนาคาร แอปจะอ่านยอดเงิน วันที่ และหมวดหมู่มาเติมให้ คุณตรวจก่อนแล้วค่อยกดบันทึก"
        />
      ) : null}

      {image !== null ? (
        <Card style={styles.previewCard}>
          <Image
            source={{ uri: image.uri }}
            style={styles.preview}
            resizeMode="cover"
            accessibilityLabel="รูปสลิปที่เลือก"
          />
          <View style={styles.previewBody}>
            {reading ? (
              <View style={styles.readingRow}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.previewText}>กำลังอ่านสลิป รอสักครู่</Text>
              </View>
            ) : status === 'ready' ? (
              <Text style={styles.previewText}>อ่านสลิปแล้ว ตรวจยอดเงิน วันที่ และหมวดหมู่ด้านล่างให้ถูกก่อนกดบันทึก</Text>
            ) : (
              <Text style={styles.previewText}>กรอกหรือแก้ข้อมูลเองได้ในฟอร์มด้านล่าง</Text>
            )}
          </View>
        </Card>
      ) : null}

      {image !== null && !reading ? (
        <TransactionForm
          value={form}
          onChange={(next) => {
            setForm(next);
            if (error !== null) setError(null);
          }}
          categories={categories}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewCard: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.md },
  preview: { width: 72, height: 96, borderRadius: radius.sm, backgroundColor: colors.track },
  previewBody: { flex: 1 },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  previewText: { ...font.body, color: colors.inkSoft, flexShrink: 1 },
});

import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, space } from '@/lib/theme';
import { IconButton } from './ui';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** ปุ่มหรือองค์ประกอบด้านขวาของหัวหน้าจอ */
  right?: ReactNode;
  /** ใส่เมื่อเป็นหน้าย่อยที่ต้องมีปุ่มย้อนกลับ */
  onBack?: () => void;
  /** แถบล่างที่ติดอยู่กับขอบจอ (เช่น ปุ่มบันทึก) อยู่ในระยะนิ้วโป้งและลอยเหนือคีย์บอร์ด */
  footer?: ReactNode;
  /** false เมื่อเนื้อหาเลื่อนเองอยู่แล้ว เช่น FlatList */
  scroll?: boolean;
  /** true เมื่อหน้านี้ไม่ได้อยู่ในแท็บ จึงต้องเว้นขอบล่างของระบบเอง */
  padBottomInset?: boolean;
  children: ReactNode;
};

/**
 * โครงหน้าจอมาตรฐาน: เว้นขอบบนตามแถบสถานะ (แอปแสดงผลแบบเต็มจอ edge-to-edge บน Android 15 ขึ้นไป),
 * หัวหน้าจอ, เนื้อหาเลื่อนได้ และแถบล่างที่ขยับหนีคีย์บอร์ด
 */
export function Screen({
  title,
  subtitle,
  right,
  onBack,
  footer,
  scroll = true,
  padBottomInset = false,
  children,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = padBottomInset ? insets.bottom : 0;

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        {onBack !== undefined ? <IconButton icon="chevron-back" label="ย้อนกลับ" onPress={onBack} /> : null}
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle !== undefined ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ?? null}
      </View>

      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: space.xxl + (footer === undefined ? bottomInset : 0) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}

      {footer !== undefined ? (
        <View style={[styles.footer, { paddingBottom: space.md + bottomInset }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
    minHeight: 60,
  },
  headerText: { flex: 1 },
  title: { ...font.title, color: colors.ink },
  subtitle: { ...font.caption, color: colors.muted },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    gap: space.sm,
  },
});

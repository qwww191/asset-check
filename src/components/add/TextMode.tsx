import type { ReactNode } from 'react';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { TransactionForm, formFromValues, validateForm } from '@/components/TransactionForm';
import type { FormValue, ValidForm } from '@/components/TransactionForm';
import { Button, Card, FieldLabel, IconButton, Notice } from '@/components/ui';
import { addTransactions } from '@/db/queries';
import type { Category } from '@/db/types';
import { matchCategory } from '@/lib/categories';
import { parseExpenseText } from '@/lib/claude';
import { formatRelativeDay, todayISO } from '@/lib/date';
import { errorMessage } from '@/lib/errors';
import { formatBaht, parseAmount } from '@/lib/money';
import { getApiKey, getModel } from '@/lib/secure';
import { colors, font, radius, space } from '@/lib/theme';

type TextModeProps = {
  categories: Category[];
  top: ReactNode;
  apiReady: boolean;
  onOpenSettings: () => void;
  onSaved: (message: string) => void;
};

type DraftItem = { key: string; form: FormValue };

/**
 * โหมดพิมพ์ภาษาคน: พิมพ์สั้นๆ เช่น "กะเพรา 65 โค้ก 20"
 * Claude แตกเป็นรายการย่อยพร้อมหมวดหมู่ ผู้ใช้ดูทวน แก้ได้ แล้วกดบันทึกทั้งหมดครั้งเดียว
 */
export function TextMode({ categories, top, apiReady, onOpenSettings, onSaved }: TextModeProps) {
  const db = useSQLiteContext();
  const [text, setText] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parse = async () => {
    const input = text.trim();
    if (input === '') {
      setError('พิมพ์รายการก่อน เช่น กะเพรา 65 โค้ก 20');
      return;
    }
    Keyboard.dismiss();
    setParsing(true);
    setError(null);
    try {
      const apiKey = await getApiKey();
      if (apiKey === null) {
        setError('ยังไม่ได้ใส่ API Key ใส่ได้ที่หน้าตั้งค่า');
        return;
      }
      const model = await getModel();
      const parsed = await parseExpenseText({
        apiKey,
        model,
        text: input,
        categoryNames: categories.map((category) => category.name),
        today: todayISO(),
      });
      if (parsed.length === 0) {
        setError('ไม่พบรายการที่มีจำนวนเงินในข้อความนี้ ลองพิมพ์ชื่อรายการตามด้วยราคา เช่น กาแฟ 55');
        return;
      }
      const stamp = Date.now();
      setItems(
        parsed.map((item, index) => ({
          key: `${stamp}-${index}`,
          form: formFromValues({
            amount: item.amount,
            categoryId: matchCategory(categories, item.categoryName)?.id ?? null,
            note: item.note,
            date: item.date,
          }),
        }))
      );
      setExpandedKey(null);
    } catch (e) {
      setError(errorMessage(e, 'แยกรายการไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setParsing(false);
    }
  };

  const updateItem = (key: string, form: FormValue) => {
    setItems(items.map((item) => (item.key === key ? { ...item, form } : item)));
    if (error !== null) setError(null);
  };

  const removeItem = (key: string) => {
    setItems(items.filter((item) => item.key !== key));
    if (expandedKey === key) setExpandedKey(null);
  };

  const startOver = () => {
    setItems([]);
    setExpandedKey(null);
    setError(null);
  };

  const saveAll = async () => {
    const valid: ValidForm[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item === undefined) continue;
      const result = validateForm(item.form);
      if (!result.ok) {
        setExpandedKey(item.key);
        setError(`รายการที่ ${i + 1}: ${result.message}`);
        return;
      }
      valid.push(result.data);
    }
    if (valid.length === 0) return;

    setSaving(true);
    setError(null);
    try {
      await addTransactions(
        db,
        valid.map((data) => ({ ...data, source: 'text' as const }))
      );
      const sum = valid.reduce((acc, data) => acc + data.amount, 0);
      setItems([]);
      setText('');
      setExpandedKey(null);
      onSaved(`บันทึกแล้ว ${valid.length} รายการ รวม ${formatBaht(sum)}`);
    } catch (e) {
      setError(errorMessage(e, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setSaving(false);
    }
  };

  const draftTotal = items.reduce((acc, item) => acc + (parseAmount(item.form.amountText) ?? 0), 0);
  const hasItems = items.length > 0;

  let footer: ReactNode;
  if (!apiReady) {
    footer = <Button label="ไปใส่ API Key ที่หน้าตั้งค่า" icon="key" onPress={onOpenSettings} />;
  } else if (!hasItems) {
    footer = (
      <Button
        label="แยกรายการให้หน่อย"
        icon="sparkles"
        loading={parsing}
        disabled={text.trim() === ''}
        onPress={() => {
          void parse();
        }}
      />
    );
  } else {
    footer = (
      <>
        <Button
          label={`บันทึก ${items.length} รายการ รวม ${formatBaht(draftTotal)}`}
          icon="checkmark-done"
          loading={saving}
          onPress={() => {
            void saveAll();
          }}
        />
        <Button label="พิมพ์ใหม่" icon="refresh" variant="ghost" compact disabled={saving} onPress={startOver} />
      </>
    );
  }

  return (
    <Screen title="เพิ่มรายจ่าย" footer={footer}>
      {top}

      {!apiReady ? (
        <Notice
          tone="info"
          message="โหมดนี้ใช้ Claude แยกรายการให้ ต้องใส่ Anthropic API Key ของคุณก่อน (เก็บแบบเข้ารหัสในเครื่องนี้เท่านั้น)"
        />
      ) : null}

      {error !== null ? <Notice tone="error" message={error} /> : null}

      {!hasItems ? (
        <View>
          <FieldLabel>พิมพ์รายการแบบที่พูด</FieldLabel>
          <TextInput
            accessibilityLabel="ข้อความรายจ่าย"
            value={text}
            onChangeText={(next) => {
              setText(next);
              if (error !== null) setError(null);
            }}
            placeholder="เช่น กะเพรา 65 โค้ก 20"
            placeholderTextColor={colors.faint}
            multiline
            editable={!parsing}
            maxLength={500}
            style={styles.textInput}
          />
          <Text style={styles.help}>
            พิมพ์หลายรายการรวมกันได้ บอกวันได้ด้วย เช่น "เมื่อวาน ค่าแท็กซี่ 120"
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          <Text style={styles.help}>ตรวจรายการด้านล่าง แตะเพื่อแก้ไข แล้วกดบันทึกครั้งเดียวได้ทั้งหมด</Text>
          {items.map((item) => {
            const category = categories.find((entry) => entry.id === item.form.categoryId) ?? null;
            const amount = parseAmount(item.form.amountText);
            const expanded = expandedKey === item.key;
            return (
              <Card key={item.key} style={styles.itemCard}>
                <View style={styles.itemHead}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${item.form.note} ${amount !== null ? formatBaht(amount) : 'ยังไม่มียอดเงิน'}`}
                    accessibilityHint="แตะเพื่อแก้ไขรายการนี้"
                    accessibilityState={{ expanded }}
                    onPress={() => setExpandedKey(expanded ? null : item.key)}
                    style={({ pressed }) => [styles.itemSummary, pressed && styles.pressed]}>
                    <View
                      style={[styles.itemIcon, { backgroundColor: category !== null ? category.color : colors.faint }]}>
                      <Icon name={category !== null ? category.icon : 'help'} size={18} color="#FFFFFF" />
                    </View>
                    <View style={styles.itemBody}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.form.note !== '' ? item.form.note : 'ไม่มีโน้ต'}
                      </Text>
                      <Text style={styles.itemDetail} numberOfLines={1}>
                        {category !== null ? category.name : 'ยังไม่เลือกหมวด'} | {formatRelativeDay(item.form.date)}
                      </Text>
                    </View>
                    <Text style={styles.itemAmount}>{amount !== null ? formatBaht(amount) : '฿ ?'}</Text>
                    <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                  </Pressable>
                  <IconButton
                    icon="trash-outline"
                    label="ลบรายการนี้ออกจากรายการที่จะบันทึก"
                    color={colors.dangerInk}
                    onPress={() => removeItem(item.key)}
                  />
                </View>
                {expanded ? (
                  <View style={styles.itemEditor}>
                    <TransactionForm
                      compact
                      value={item.form}
                      onChange={(form) => updateItem(item.key, form)}
                      categories={categories}
                    />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  textInput: {
    ...font.body,
    fontSize: 17,
    lineHeight: 26,
    minHeight: 132,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  help: { ...font.caption, color: colors.muted, marginTop: space.sm },
  list: { gap: space.sm },
  itemCard: { padding: space.sm },
  itemHead: { flexDirection: 'row', alignItems: 'center' },
  itemSummary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52 },
  pressed: { opacity: 0.6 },
  itemIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  itemBody: { flex: 1 },
  itemTitle: { ...font.bodyStrong, color: colors.ink },
  itemDetail: { ...font.caption, color: colors.muted },
  itemAmount: { ...font.bodyStrong, color: colors.ink, fontVariant: ['tabular-nums'] },
  itemEditor: {
    marginTop: space.sm,
    paddingTop: space.md,
    paddingHorizontal: space.sm,
    paddingBottom: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
});

import { useCallback, useState } from 'react';
import { Alert, Keyboard, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Button, Card, FieldLabel, IconButton, Notice, SectionTitle } from '@/components/ui';
import {
  addCategory,
  countTransactionsInCategory,
  deleteCategory,
  getCategories,
  getDefaultBudget,
  setDefaultBudget,
} from '@/db/queries';
import { FALLBACK_CATEGORY_NAME } from '@/db/schema';
import type { Category } from '@/db/types';
import { DEFAULT_MODEL, testConnection } from '@/lib/claude';
import { errorMessage } from '@/lib/errors';
import { amountToInput, formatBaht, parseAmount, sanitizeAmountInput } from '@/lib/money';
import { deleteApiKey, getApiKey, getModel, saveApiKey, saveModel } from '@/lib/secure';
import { CATEGORY_COLORS, CATEGORY_ICONS, NEUTRAL_CATEGORY_COLOR, colors, font, radius, space } from '@/lib/theme';

type Feedback = { tone: 'success' | 'error' | 'info'; message: string };

const CONSOLE_URL = 'https://platform.claude.com/';
const COLOR_CHOICES = [...CATEGORY_COLORS, NEUTRAL_CATEGORY_COLOR];

/** หน้าตั้งค่า: API Key ของ Anthropic, งบประมาณรายเดือน และจัดการหมวดหมู่ */
export default function SettingsScreen() {
  const db = useSQLiteContext();

  // --- API Key ---
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [modelInput, setModelInput] = useState(DEFAULT_MODEL);
  const [testing, setTesting] = useState(false);
  const [apiFeedback, setApiFeedback] = useState<Feedback | null>(null);

  // --- งบประมาณ ---
  const [budgetText, setBudgetText] = useState('');
  const [savedBudget, setSavedBudget] = useState<number | null>(null);
  const [budgetFeedback, setBudgetFeedback] = useState<Feedback | null>(null);

  // --- หมวดหมู่ ---
  const [categories, setCategories] = useState<Category[]>([]);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState<string>(CATEGORY_ICONS[0] ?? 'pricetag');
  const [newColor, setNewColor] = useState<string | null>(null);
  const [categoryFeedback, setCategoryFeedback] = useState<Feedback | null>(null);

  const reloadCategories = useCallback(async () => {
    setCategories(await getCategories(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getApiKey(), getModel(), getDefaultBudget(db), getCategories(db)])
        .then(([apiKey, model, budget, nextCategories]) => {
          if (!alive) return;
          setApiKeyInput(apiKey ?? '');
          setHasSavedKey(apiKey !== null);
          setModelInput(model);
          setSavedBudget(budget);
          setBudgetText(budget !== null ? amountToInput(budget) : '');
          setCategories(nextCategories);
        })
        .catch((e: unknown) => {
          if (alive) setApiFeedback({ tone: 'error', message: errorMessage(e, 'โหลดการตั้งค่าไม่สำเร็จ') });
        });
      return () => {
        alive = false;
      };
    }, [db])
  );

  /* ---------- API Key ---------- */

  const saveKey = async () => {
    const key = apiKeyInput.trim();
    if (key === '') {
      setApiFeedback({ tone: 'error', message: 'วาง API Key ลงในช่องก่อน' });
      return;
    }
    try {
      await saveApiKey(key);
      await saveModel(modelInput);
      setHasSavedKey(true);
      setApiKeyInput(key);
      Keyboard.dismiss();
      setApiFeedback({ tone: 'success', message: 'บันทึก API Key แล้ว' });
    } catch (e) {
      setApiFeedback({ tone: 'error', message: errorMessage(e, 'บันทึก API Key ไม่สำเร็จ') });
    }
  };

  const runTest = async () => {
    const key = apiKeyInput.trim();
    if (key === '') {
      setApiFeedback({ tone: 'error', message: 'วาง API Key ลงในช่องก่อนทดสอบ' });
      return;
    }
    const model = modelInput.trim() === '' ? DEFAULT_MODEL : modelInput.trim();
    Keyboard.dismiss();
    setTesting(true);
    setApiFeedback(null);
    try {
      await testConnection(key, model);
      setApiFeedback({
        tone: 'success',
        message: hasSavedKey
          ? `เชื่อมต่อสำเร็จ ใช้รุ่น ${model} ได้`
          : `เชื่อมต่อสำเร็จ ใช้รุ่น ${model} ได้ อย่าลืมกดบันทึก API Key`,
      });
    } catch (e) {
      setApiFeedback({ tone: 'error', message: errorMessage(e, 'ทดสอบการเชื่อมต่อไม่สำเร็จ') });
    } finally {
      setTesting(false);
    }
  };

  const confirmRemoveKey = () => {
    Alert.alert('ลบ API Key ออกจากเครื่องนี้ไหม', 'โหมดสแกนสลิปและพิมพ์ภาษาคนจะใช้ไม่ได้จนกว่าจะใส่ Key ใหม่', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ Key',
        style: 'destructive',
        onPress: () => {
          deleteApiKey()
            .then(() => {
              setApiKeyInput('');
              setHasSavedKey(false);
              setApiFeedback({ tone: 'info', message: 'ลบ API Key แล้ว' });
            })
            .catch((e: unknown) => setApiFeedback({ tone: 'error', message: errorMessage(e, 'ลบ API Key ไม่สำเร็จ') }));
        },
      },
    ]);
  };

  /* ---------- งบประมาณ ---------- */

  const saveBudget = async () => {
    const amount = parseAmount(budgetText);
    if (amount === null) {
      setBudgetFeedback({ tone: 'error', message: 'ใส่งบเป็นตัวเลขที่มากกว่า 0' });
      return;
    }
    try {
      await setDefaultBudget(db, amount);
      setSavedBudget(amount);
      Keyboard.dismiss();
      setBudgetFeedback({ tone: 'success', message: `ตั้งงบเดือนละ ${formatBaht(amount)} แล้ว` });
    } catch (e) {
      setBudgetFeedback({ tone: 'error', message: errorMessage(e, 'บันทึกงบไม่สำเร็จ') });
    }
  };

  const clearBudget = async () => {
    try {
      await setDefaultBudget(db, null);
      setSavedBudget(null);
      setBudgetText('');
      setBudgetFeedback({ tone: 'info', message: 'ยกเลิกงบรายเดือนแล้ว' });
    } catch (e) {
      setBudgetFeedback({ tone: 'error', message: errorMessage(e, 'ยกเลิกงบไม่สำเร็จ') });
    }
  };

  /* ---------- หมวดหมู่ ---------- */

  const usedColors = new Set(categories.map((category) => category.color.toUpperCase()));
  const suggestedColor =
    CATEGORY_COLORS.find((color) => !usedColors.has(color.toUpperCase())) ?? CATEGORY_COLORS[0] ?? NEUTRAL_CATEGORY_COLOR;
  const pickedColor = newColor ?? suggestedColor;

  const createCategory = async () => {
    try {
      await addCategory(db, { name: newName, icon: newIcon, color: pickedColor });
      const name = newName.trim();
      setNewName('');
      setNewColor(null);
      Keyboard.dismiss();
      await reloadCategories();
      setCategoryFeedback({ tone: 'success', message: `เพิ่มหมวด "${name}" แล้ว` });
    } catch (e) {
      setCategoryFeedback({ tone: 'error', message: errorMessage(e, 'เพิ่มหมวดหมู่ไม่สำเร็จ') });
    }
  };

  const confirmDeleteCategory = async (category: Category) => {
    let count = 0;
    try {
      count = await countTransactionsInCategory(db, category.id);
    } catch {
      count = 0;
    }
    const detail =
      count > 0
        ? `มี ${count} รายการในหมวดนี้ จะถูกย้ายไปหมวด "${FALLBACK_CATEGORY_NAME}"`
        : 'ยังไม่มีรายการในหมวดนี้';
    Alert.alert(`ลบหมวด "${category.name}" ไหม`, detail, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบหมวด',
        style: 'destructive',
        onPress: () => {
          deleteCategory(db, category.id)
            .then(async (moved) => {
              await reloadCategories();
              setCategoryFeedback({
                tone: 'info',
                message:
                  moved > 0
                    ? `ลบหมวด "${category.name}" แล้ว ย้าย ${moved} รายการไปหมวด "${FALLBACK_CATEGORY_NAME}"`
                    : `ลบหมวด "${category.name}" แล้ว`,
              });
            })
            .catch((e: unknown) =>
              setCategoryFeedback({ tone: 'error', message: errorMessage(e, 'ลบหมวดหมู่ไม่สำเร็จ') })
            );
        },
      },
    ]);
  };

  return (
    <Screen title="ตั้งค่า">
      {/* ---------- Anthropic API Key ---------- */}
      <Card style={styles.card}>
        <SectionTitle
          title="Anthropic API Key"
          right={
            <View style={styles.badge}>
              <Icon
                name={hasSavedKey ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={hasSavedKey ? colors.primary : colors.muted}
              />
              <Text style={[styles.badgeText, hasSavedKey && styles.badgeTextOn]}>
                {hasSavedKey ? 'บันทึกแล้ว' : 'ยังไม่ได้ใส่'}
              </Text>
            </View>
          }
        />
        <Text style={styles.help}>
          ใช้กับโหมดสแกนสลิปและพิมพ์ภาษาคน Key เก็บแบบเข้ารหัสในเครื่องนี้ และส่งไปที่ Anthropic โดยตรงเท่านั้น
        </Text>

        <View>
          <FieldLabel>API Key</FieldLabel>
          <View style={styles.inputRow}>
            <TextInput
              accessibilityLabel="Anthropic API Key"
              value={apiKeyInput}
              onChangeText={(text) => {
                setApiKeyInput(text);
                if (apiFeedback !== null) setApiFeedback(null);
              }}
              placeholder="sk-ant-..."
              placeholderTextColor={colors.faint}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={[styles.input, styles.inputFlex]}
            />
            <IconButton
              icon={showKey ? 'eye-off' : 'eye'}
              label={showKey ? 'ซ่อน API Key' : 'แสดง API Key'}
              onPress={() => setShowKey(!showKey)}
            />
          </View>
        </View>

        <View>
          <FieldLabel>รุ่นโมเดล</FieldLabel>
          <TextInput
            accessibilityLabel="รุ่นโมเดล"
            value={modelInput}
            onChangeText={setModelInput}
            placeholder={DEFAULT_MODEL}
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            style={styles.input}
          />
          <Text style={styles.helpSmall}>
            ค่าเริ่มต้นคือ {DEFAULT_MODEL} (Sonnet รุ่นล่าสุดตอนสร้างแอป) เปลี่ยนเมื่อมีรุ่นใหม่ได้โดยไม่ต้องบิลด์แอปใหม่
          </Text>
        </View>

        {apiFeedback !== null ? <Notice tone={apiFeedback.tone} message={apiFeedback.message} /> : null}

        <View style={styles.buttonRow}>
          <Button
            label="บันทึก"
            icon="save-outline"
            compact
            style={styles.flex}
            onPress={() => {
              void saveKey();
            }}
          />
          <Button
            label="ทดสอบการเชื่อมต่อ"
            icon="pulse"
            variant="secondary"
            compact
            loading={testing}
            style={styles.flexWide}
            onPress={() => {
              void runTest();
            }}
          />
        </View>

        <View style={styles.linkRow}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="เปิด Claude Console เพื่อสร้าง API Key"
            hitSlop={8}
            onPress={() => {
              Linking.openURL(CONSOLE_URL).catch(() => {
                setApiFeedback({ tone: 'info', message: `เปิดลิงก์ไม่ได้ เข้าเองได้ที่ ${CONSOLE_URL}` });
              });
            }}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <Text style={styles.linkLabel}>สร้าง Key ที่ Claude Console</Text>
          </Pressable>
          {hasSavedKey ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="ลบ API Key ออกจากเครื่อง"
              hitSlop={8}
              onPress={confirmRemoveKey}
              style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
              <Text style={styles.dangerLabel}>ลบ Key</Text>
            </Pressable>
          ) : null}
        </View>
      </Card>

      {/* ---------- งบประมาณรายเดือน ---------- */}
      <Card style={styles.card}>
        <SectionTitle title="งบประมาณรายเดือน" />
        <Text style={styles.help}>
          {savedBudget !== null
            ? `ตอนนี้ตั้งไว้เดือนละ ${formatBaht(savedBudget)} ใช้กับทุกเดือน`
            : 'ตั้งงบเพื่อให้หน้าแรกแสดงว่าใช้ไปแล้วกี่เปอร์เซ็นต์และเหลือเท่าไร'}
        </Text>
        <View style={styles.inputRow}>
          <Text style={styles.currency}>฿</Text>
          <TextInput
            accessibilityLabel="งบประมาณต่อเดือน หน่วยบาท"
            value={budgetText}
            onChangeText={(text) => {
              setBudgetText(sanitizeAmountInput(text));
              if (budgetFeedback !== null) setBudgetFeedback(null);
            }}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="เช่น 15000"
            placeholderTextColor={colors.faint}
            maxLength={12}
            style={[styles.input, styles.inputFlex]}
          />
        </View>
        {budgetFeedback !== null ? <Notice tone={budgetFeedback.tone} message={budgetFeedback.message} /> : null}
        <View style={styles.buttonRow}>
          <Button
            label="บันทึกงบ"
            icon="save-outline"
            compact
            style={styles.flex}
            onPress={() => {
              void saveBudget();
            }}
          />
          {savedBudget !== null ? (
            <Button
              label="ยกเลิกงบ"
              variant="secondary"
              compact
              style={styles.flex}
              onPress={() => {
                void clearBudget();
              }}
            />
          ) : null}
        </View>
      </Card>

      {/* ---------- หมวดหมู่ ---------- */}
      <Card style={styles.card}>
        <SectionTitle title="หมวดหมู่" />
        <View>
          {categories.map((category, index) => {
            const locked = category.name === FALLBACK_CATEGORY_NAME;
            return (
              <View key={category.id} style={[styles.categoryRow, index > 0 && styles.divider]}>
                <View style={[styles.categoryIcon, { backgroundColor: category.color }]}>
                  <Icon name={category.icon} size={16} color="#FFFFFF" />
                </View>
                <Text style={styles.categoryName} numberOfLines={1}>
                  {category.name}
                </Text>
                {locked ? (
                  <Text style={styles.lockedText}>หมวดสำรอง ลบไม่ได้</Text>
                ) : (
                  <IconButton
                    icon="trash-outline"
                    label={`ลบหมวด ${category.name}`}
                    color={colors.dangerInk}
                    onPress={() => {
                      void confirmDeleteCategory(category);
                    }}
                  />
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.addBlock}>
          <FieldLabel>เพิ่มหมวดหมู่ใหม่</FieldLabel>
          <TextInput
            accessibilityLabel="ชื่อหมวดหมู่ใหม่"
            value={newName}
            onChangeText={(text) => {
              setNewName(text);
              if (categoryFeedback !== null) setCategoryFeedback(null);
            }}
            placeholder="ชื่อหมวด เช่น สุขภาพ"
            placeholderTextColor={colors.faint}
            maxLength={24}
            style={styles.input}
          />

          <Text style={styles.pickerLabel}>ไอคอน</Text>
          <View style={styles.pickerGrid}>
            {CATEGORY_ICONS.map((icon) => {
              const selected = icon === newIcon;
              return (
                <Pressable
                  key={icon}
                  accessibilityRole="button"
                  accessibilityLabel={`ไอคอน ${icon}`}
                  accessibilityState={{ selected }}
                  onPress={() => setNewIcon(icon)}
                  style={({ pressed }) => [
                    styles.iconChoice,
                    selected && { backgroundColor: pickedColor, borderColor: pickedColor },
                    pressed && styles.pressed,
                  ]}>
                  <Icon name={icon} size={20} color={selected ? '#FFFFFF' : colors.inkSoft} />
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.pickerLabel}>สี</Text>
          <View style={styles.pickerGrid}>
            {COLOR_CHOICES.map((color) => {
              const selected = color === pickedColor;
              return (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`สี ${color}`}
                  accessibilityState={{ selected }}
                  onPress={() => setNewColor(color)}
                  style={({ pressed }) => [styles.colorChoice, selected && styles.colorChoiceOn, pressed && styles.pressed]}>
                  <View style={[styles.colorDot, { backgroundColor: color }]}>
                    {selected ? <Icon name="checkmark" size={16} color="#FFFFFF" /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {categoryFeedback !== null ? (
            <Notice tone={categoryFeedback.tone} message={categoryFeedback.message} />
          ) : null}

          <Button
            label="เพิ่มหมวดหมู่"
            icon="add"
            variant="secondary"
            compact
            disabled={newName.trim() === ''}
            onPress={() => {
              void createCategory();
            }}
          />
        </View>
      </Card>

      <Text style={styles.footnote}>
        ข้อมูลรายจ่ายทั้งหมดเก็บในเครื่องนี้ (SQLite) ใช้งานได้โดยไม่ต้องต่อเน็ต มีเพียงโหมดสแกนสลิปและพิมพ์ภาษาคนที่ส่งรูปหรือข้อความไปให้
        Claude ประมวลผล
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  flex: { flex: 1 },
  flexWide: { flex: 1.6 },
  help: { ...font.body, color: colors.inkSoft },
  helpSmall: { ...font.caption, color: colors.muted, marginTop: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  badgeText: { ...font.caption, color: colors.muted },
  badgeTextOn: { color: colors.primary, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    ...font.body,
    minHeight: 52,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
    color: colors.ink,
  },
  inputFlex: { flex: 1 },
  currency: { ...font.title, color: colors.muted },
  buttonRow: { flexDirection: 'row', gap: space.sm },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { minHeight: 36, justifyContent: 'center' },
  linkLabel: { ...font.bodyStrong, color: colors.primary, textDecorationLine: 'underline' },
  dangerLabel: { ...font.bodyStrong, color: colors.dangerInk },
  pressed: { opacity: 0.6 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  categoryIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  categoryName: { ...font.body, color: colors.ink, flex: 1 },
  lockedText: { ...font.caption, color: colors.muted },
  addBlock: {
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  pickerLabel: { ...font.caption, color: colors.muted, marginTop: space.xs },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  iconChoice: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  colorChoice: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorChoiceOn: { borderColor: colors.ink },
  colorDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  footnote: { ...font.caption, color: colors.muted, textAlign: 'center', paddingHorizontal: space.lg },
});

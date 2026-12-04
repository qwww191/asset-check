import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category } from '@/db/types';
import { colors, font, radius, space } from '@/lib/theme';
import { Icon } from './Icon';

type CategoryPickerProps = {
  categories: Category[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

/** ตารางปุ่มหมวดหมู่ แตะครั้งเดียวเลือกได้เลย (ปุ่มสูง 48 เพื่อให้กดง่ายด้วยนิ้วโป้ง) */
export function CategoryPicker({ categories, selectedId, onSelect }: CategoryPickerProps) {
  return (
    <View style={styles.grid}>
      {categories.map((category) => {
        const selected = category.id === selectedId;
        return (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            accessibilityLabel={`หมวด ${category.name}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(category.id)}
            style={({ pressed }) => [styles.item, selected && styles.itemSelected, pressed && styles.pressed]}>
            <View style={[styles.iconWrap, { backgroundColor: category.color }]}>
              <Icon name={category.icon} size={16} color="#FFFFFF" />
            </View>
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
              {category.name}
            </Text>
            {selected ? <Icon name="checkmark" size={16} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  itemSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pressed: { opacity: 0.7 },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...font.body, color: colors.inkSoft, flexShrink: 1 },
  labelSelected: { color: colors.ink, fontWeight: '600' },
});

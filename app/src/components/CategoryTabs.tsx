import { Image, ScrollView, StyleSheet, Text } from 'react-native';
import { C, F, FS } from '../theme';
import { CATEGORY_ICONS } from './categoryIcon';
import { Press } from './motion';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

// 홈의 종류 탭. 그림 아래에 이름을 적고, 고른 것 밑에 줄을 긋는다.
export default function CategoryTabs({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => {
        const on = option === selected;
        return (
          <Press key={option} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.tab, on && styles.tabOn]} onPress={() => onSelect(option)}>
            <Image accessibilityIgnoresInvertColors source={CATEGORY_ICONS[option]} style={styles.icon} />
            <Text style={[styles.label, on && styles.on]}>{option}</Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // 아래 목록이 길어도 눌리지 않게 줄어들지 않는다(눌리면 그림 밑 이름이 잘린다).
  bar: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderBottomColor: C.line },
  row: { gap: 4, paddingHorizontal: 12, paddingTop: 10 },
  tab: { minWidth: 54, alignItems: 'center', gap: 4, paddingBottom: 9, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: C.ink },
  icon: { width: 36, height: 36 },
  label: { fontSize: FS.small, fontFamily: F.sb, color: C.sub },
  on: { color: C.ink },
});

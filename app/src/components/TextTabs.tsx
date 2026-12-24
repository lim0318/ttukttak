import { ScrollView, StyleSheet, Text } from 'react-native';
import { C, F, FS, S } from '../theme';
import { Press } from './motion';

type Props = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  /** 고른 글자 밑에 줄을 긋고 아래를 가는 선으로 나눈다(홈의 종류 탭) */
  underline?: boolean;
};

// 칩 모양 없이 글자만 있는 가벼운 전환. 고른 글자만 진하고 굵다.
export default function TextTabs({ options, selected, onSelect, underline }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.bar, underline && styles.ruled]}
      contentContainerStyle={underline ? styles.tabRow : styles.row}
    >
      {options.map(option => {
        const on = option === selected;
        return (
          <Press scaleTo={0.98}
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={6}
            style={underline ? [styles.tab, on && styles.tabOn] : undefined}
            onPress={() => onSelect(option)}
          >
            <Text style={[styles.label, on && styles.on]}>{option}</Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  ruled: { borderBottomWidth: 1, borderBottomColor: C.line },
  row: { gap: 16, paddingHorizontal: S.page, paddingVertical: 10 },
  tabRow: { gap: 19, paddingHorizontal: S.page },
  tab: { paddingTop: 8, paddingBottom: 9, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: C.ink },
  label: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  on: { fontFamily: F.b, color: C.ink },
});

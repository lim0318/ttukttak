import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { C, F } from '../theme';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

// 고른 것에 밑줄이 있는 글자 탭
export default function TopTabs({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === selected }}
          onPress={() => onSelect(option)}
          style={[styles.tab, option === selected && styles.on]}
        >
          <Text style={[styles.label, option === selected && styles.onLabel]}>{option}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderBottomColor: C.line },
  row: { paddingHorizontal: 12 },
  tab: { paddingHorizontal: 9, paddingTop: 14, paddingBottom: 11, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  on: { borderBottomColor: C.acc },
  label: { fontSize: 16, fontFamily: F.r, color: C.sub },
  onLabel: { fontFamily: F.b, color: C.acc },
});

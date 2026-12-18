import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { C, F, FS } from '../theme';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

// 칩 모양 없이 글자만 있는 가벼운 전환. 고른 글자만 진하고 굵다.
export default function TextTabs({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === selected }}
          hitSlop={6}
          onPress={() => onSelect(option)}
        >
          <Text style={[styles.label, option === selected && styles.on]}>{option}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  row: { gap: 16, paddingHorizontal: 16, paddingVertical: 10 },
  label: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  on: { fontFamily: F.b, color: C.ink },
});

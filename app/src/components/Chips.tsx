import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { C, F } from '../theme';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

export default function Chips({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === selected }}
          onPress={() => onSelect(option)}
          style={[styles.chip, option === selected && styles.on]}
        >
          <Text style={[styles.label, option === selected && styles.onLabel]}>{option}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  row: { gap: 8, paddingVertical: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: C.line },
  on: { backgroundColor: C.ink, borderColor: C.ink },
  label: { fontSize: 14, fontFamily: F.r, color: C.ink },
  onLabel: { color: C.bg, fontFamily: F.sb },
});

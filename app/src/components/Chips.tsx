import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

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
  row: { gap: 8, padding: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#f1f3f5' },
  on: { backgroundColor: '#d9480f' },
  label: { fontSize: 15, color: '#212529' },
  onLabel: { color: '#fff', fontWeight: '700' },
});

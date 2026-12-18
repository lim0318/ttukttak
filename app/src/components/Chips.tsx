import { ScrollView, StyleSheet } from 'react-native';
import Chip from './Chip';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

export default function Chips({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => (
        <Chip key={option} label={option} variant="line" on={option === selected} onPress={() => onSelect(option)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  row: { gap: 8, paddingVertical: 8 },
});

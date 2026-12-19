import { ScrollView, StyleSheet, View } from 'react-native';
import Chip from './Chip';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void; /** 한 줄에 다 안 들어가면 줄을 바꾼다(옆으로 밀지 않음) */ wrap?: boolean };

export default function Chips({ options, selected, onSelect, wrap }: Props) {
  if (wrap) {
    return (
      <View style={styles.wrap}>
        {options.map(option => (
          <Chip key={option} label={option} variant="line" on={option === selected} onPress={() => onSelect(option)} />
        ))}
      </View>
    );
  }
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
});

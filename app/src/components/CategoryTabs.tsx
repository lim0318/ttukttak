import { ScrollView, StyleSheet, Text } from 'react-native';
import { C, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = { options: readonly string[]; selected: string; onSelect: (option: string) => void };

// 홈의 종류 알약. 이름만 적고, 고른 것은 검게 채운다. 위쪽이 화면을 덜 차지하게 한 줄로 낮게 둔다.
export default function CategoryTabs({ options, selected, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => {
        const on = option === selected;
        return (
          <Press key={option} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.tab, on && styles.tabOn]} onPress={() => onSelect(option)}>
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
  row: { gap: 6, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 },
  tab: { justifyContent: 'center', height: 36, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  tabOn: { borderColor: C.ink, backgroundColor: C.ink },
  label: { fontSize: FS.body - 1, fontFamily: F.sb, color: C.ink },
  on: { color: C.onAcc },
});

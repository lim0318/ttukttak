import type { ReactNode } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

// 탭 화면 위의 초록 띠. 상태 표시줄 뒤까지 칠한다.
export default function TopBar({ title, right, children }: { title: string; right?: ReactNode; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: top + 12 }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.row}>
        <Text style={styles.title}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: C.acc, paddingHorizontal: 20, paddingBottom: 14, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  title: { fontSize: 24, fontFamily: F.b, color: C.onAcc },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R, S, lift } from '../theme';

// 안내 상자. 흰 카드에 점 하나와 글. 오류나 막힌 상황은 tone="warn" 으로 빨간 점을 쓴다.
export default function Notice({ children, tone = 'info', style }: { children: ReactNode; tone?: 'info' | 'warn'; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.box, style]}>
      <View style={[styles.dot, tone === 'warn' && styles.warn]} />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: R.md, backgroundColor: C.bg, ...lift },
  dot: { width: 8, height: 8, marginTop: 7, borderRadius: 4, backgroundColor: C.sub },
  warn: { backgroundColor: C.danger },
  text: { flex: 1, fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.ink },
});
void S;

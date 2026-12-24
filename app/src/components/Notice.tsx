import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R } from '../theme';
import Icon from './Icon';
import { keepWords } from './keepWords';
import { Press } from './motion';

type Props = { children: ReactNode; tone?: 'info' | 'warn'; plain?: boolean; style?: StyleProp<ViewStyle>; onClose?: () => void };

// 안내 상자. 가는 테두리에 점 하나와 글. plain 은 상자 없이 점과 글만 쓴다. 오류나 막힌 상황은 tone="warn" 으로 빨간 점을 쓴다.
export default function Notice({ children, tone = 'info', plain, style, onClose }: Props) {
  return (
    <View style={[styles.box, plain && styles.plain, style]}>
      <View style={[styles.dot, tone === 'warn' && styles.warn]} />
      <Text style={styles.text}>{typeof children === 'string' ? keepWords(children) : children}</Text>
      {onClose ? (
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="안내 닫기" hitSlop={12} onPress={onClose} style={styles.close}>
          <Icon name="x" size={16} color={C.sub} />
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: R.md, borderWidth: 1, borderColor: C.line },
  plain: { padding: 0, borderRadius: 0, borderWidth: 0 },
  dot: { width: 8, height: 8, marginTop: 7, borderRadius: 4, backgroundColor: C.sub },
  warn: { backgroundColor: C.danger },
  text: { flex: 1, fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.ink },
  close: { marginTop: 3 },
});

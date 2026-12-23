import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, FS } from '../theme';
import Icon from './Icon';
import { Bump } from './motion';

type Props = {
  title: string;
  sub?: string;
  /** 주면 제목 아래 줄을 누를 수 있고 끝에 > 가 붙는다 */
  onSubPress?: () => void;
  /** 누를 수 있는 제목 아래 줄의 접근성 이름 */
  subLabel?: string;
  right?: ReactNode;
};

export default function TopBar({ title, sub, onSubPress, subLabel, right }: Props) {
  const { top } = useSafeAreaInsets();
  const line = sub ? (
    <Bump value={sub} style={styles.bump}>
      <View style={styles.subRow}>
        <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
        {onSubPress ? <Icon name="next" size={13} color={C.sub} /> : null}
      </View>
    </Bump>
  ) : null;
  return (
    <View style={{ paddingTop: top + 10 }}>
      <View style={styles.bar}>
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          {line && onSubPress ? (
            <Pressable accessibilityRole="button" accessibilityLabel={subLabel} hitSlop={10} style={styles.bump} onPress={onSubPress}>
              {line}
            </Pressable>
          ) : line}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bump: { alignSelf: 'flex-start' },
  // 오른쪽 아이콘이 있어도 제목이 늘 같은 높이에 있게 위에 맞춘다.
  bar: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  text: { flex: 1 },
  right: { alignSelf: 'flex-start', marginTop: 2 },
  title: { fontSize: FS.display - 2, letterSpacing: -0.3, fontFamily: F.b, color: C.ink },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
  sub: { flexShrink: 1, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

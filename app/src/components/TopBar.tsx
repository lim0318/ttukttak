import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, FS } from '../theme';
import Icon from './Icon';
import { Bump } from './motion';

type Props = {
  title: string;
  sub?: string;
  right?: ReactNode;
  /** 탭이 아닌 화면에서 맨 위에 뒤로 가기 화살표를 둔다 */
  back?: boolean;
};

export default function TopBar({ title, sub, right, back }: Props) {
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ paddingTop: top + 10 }}>
      <View style={[styles.bar, !back && styles.top]}>
        {back ? (
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로" hitSlop={12} style={styles.back} onPress={() => router.back()}>
            <Icon name="back" size={28} color={C.ink} />
          </Pressable>
        ) : null}
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          {sub ? (
            <Bump value={sub} style={styles.bump}>
              <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
            </Bump>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bump: { alignSelf: 'flex-start' },
  back: { marginRight: -2 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  // 탭 화면은 오른쪽 아이콘이 있어도 제목이 늘 같은 높이에 있게 위에 맞춘다.
  top: { alignItems: 'flex-start' },
  text: { flex: 1 },
  right: { alignSelf: 'flex-start', marginTop: 2 },
  title: { fontSize: FS.display - 2, letterSpacing: -0.3, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

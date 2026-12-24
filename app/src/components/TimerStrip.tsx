import { useRouter } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cancelTimer, getTimers, subscribeTimers } from '../flow/timers';
import { clock } from '../shared/time';
import { C, F, FS, R, S } from '../theme';
import Icon from './Icon';
import { useKeyboardShown } from './useKeyboardShown';
import { Press } from './motion';

// 요리 화면 밖에서도 타이머가 보이게 아래에 띄우는 한 줄. 누르면 그 요리 화면으로 간다.
export default function TimerStrip({ bottom, right }: { bottom: number; right: number }) {
  const inset = useSafeAreaInsets().bottom;
  const router = useRouter();
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  const typing = useKeyboardShown();
  if (typing || !timers.length) return null;
  // 끝난 것(0초)이 먼저, 그다음은 빨리 끝날 것
  const first = [...timers].sort((a, b) => a.left - b.left)[0];
  const done = first.left === 0;
  const name = [first.dish, first.label].filter(Boolean).join(' ');
  return (
    <View style={[styles.strip, done && styles.done, { bottom: inset + bottom, right }]}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${name} 타이머 보기`}
        style={styles.main}
        onPress={() => first.videoId && router.push(`/cook/${first.videoId}`)}
      >
        <Icon name="clock" size={20} weight="fill" color={done ? C.onAcc : C.accent} />
        <Text style={styles.name} numberOfLines={1}>
          {timers.length > 1 ? `${name} 외 ${timers.length - 1}개` : name}
        </Text>
        <Text style={styles.left}>{done ? '끝났어요' : clock(first.left)}</Text>
      </Press>
      {done && (
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${name} 타이머 지우기`} hitSlop={12} onPress={() => cancelTimer(first.id)}>
          <Icon name="x" size={20} color={C.onAcc} />
        </Press>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    position: 'absolute', left: S.page, height: 48, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, borderRadius: R.md, backgroundColor: C.ink,
  },
  done: { backgroundColor: C.danger },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48 },
  name: { flex: 1, fontSize: FS.body, fontFamily: F.r, color: C.onAcc },
  left: { fontSize: FS.lead, fontFamily: F.b, color: C.onAcc },
});

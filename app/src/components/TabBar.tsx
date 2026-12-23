import { reduced } from './motion';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSettings } from '../db/meta';
import { STRIP_SPACE } from '../flow/bottomSpace';
import { publishProfile, useProfile } from '../flow/profile';
import { getTimers, subscribeTimers } from '../flow/timers';
import { C } from '../theme';
import Icon, { type IconName } from './Icon';
import { useKeyboardShown } from './useKeyboardShown';

const PAD = 6;
const BORDER = 1;

const TABS: Record<string, [string, IconName]> = {
  index: ['홈', 'home'],
  fridge: ['냉장고', 'fridge'],
  menu: ['메뉴', 'calendar'],
  shopping: ['장보기', 'bag'],
  profile: ['프로필', 'user'],
};

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

// 인스타처럼 화면 위에 떠 있는 흰 알약 막대. 글자 없는 가는 아이콘이고, 고른 칸은 연한 회색 바탕이 깔린다.
// 레시피 추가는 탭이 아니라 홈의 + 버튼에서 연다.
export default function TabBar({ state, emitter, navigateToTab }: Props) {
  const { bottom } = useSafeAreaInsets();
  const db = useSQLiteContext();
  // 키보드가 올라오면 막대가 입력칸과 버튼을 가리지 않게 숨긴다.
  const typing = useKeyboardShown();
  // 고른 칸의 회색 바탕이 칸 사이를 미끄러지듯 옮겨 간다.
  const [barWidth, setBarWidth] = useState(0);
  const slide = useRef(new Animated.Value(state.index)).current;
  useEffect(() => {
    if (reduced()) slide.setValue(state.index);
    else Animated.spring(slide, { toValue: state.index, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
  }, [state.index, slide]);
  const tabWidth = (barWidth - (PAD + BORDER) * 2) / state.routes.length;
  const { photo } = useProfile();
  useEffect(() => {
    getSettings(db).then(s => publishProfile({ name: s.name, photo: s.photo }));
  }, [db]);
  const items = state.routes.map((route, n) => {
    const [label, icon] = TABS[route.name];
    const on = state.index === n;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        style={styles.tab}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !event.defaultPrevented) navigateToTab(route.key);
        }}
      >
        {route.name === 'profile' && photo ? (
          <Image accessibilityLabel="내 사진" style={[styles.photo, on && styles.photoOn]} source={{ uri: photo }} />
        ) : (
          <Icon name={icon} size={27} weight="regular" color={C.ink} />
        )}
      </Pressable>
    );
  });
  if (typing) return null;
  return (
    <View style={[styles.bar, { bottom: bottom + 12 }]} onLayout={e => setBarWidth(e.nativeEvent.layout.width)}>
      {barWidth > 0 && (
        <Animated.View
          style={[styles.slider, { width: tabWidth, transform: [{ translateX: Animated.add(PAD, Animated.multiply(slide, tabWidth)) }] }]}
        />
      )}
      {items}
    </View>
  );
}

/** 아래 막대(높이 54 + 띄움 12), 타이머 줄, 휴대폰 아래 영역에 가리지 않게 목록 아래에 두는 여백 */
export function useTabSpace(): number {
  const { bottom } = useSafeAreaInsets();
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  return bottom + 54 + 12 + 24 + (timers.length ? STRIP_SPACE : 0);
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 14, right: 14, height: 54, borderRadius: 27, paddingHorizontal: PAD,
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderWidth: BORDER, borderColor: C.line,
  },
  tab: { flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  slider: { position: 'absolute', left: 0, top: 6 - BORDER, height: 42, borderRadius: 21, backgroundColor: C.band },
  photo: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.band },
  photoOn: { borderWidth: 2, borderColor: C.ink },
});

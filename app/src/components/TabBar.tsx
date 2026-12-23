import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useSyncExternalStore } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSettings } from '../db/meta';
import { STRIP_SPACE, TAB_HEIGHT } from '../flow/bottomSpace';
import { publishProfile, useProfile } from '../flow/profile';
import { getTimers, subscribeTimers } from '../flow/timers';
import { C, F, FS } from '../theme';
import Icon, { type IconName } from './Icon';
import { useKeyboardShown } from './useKeyboardShown';

const TABS: Record<string, [string, IconName]> = {
  index: ['홈', 'home'],
  fridge: ['냉장고', 'fridge'],
  menu: ['메뉴', 'calendar'],
  shopping: ['장보기', 'bag'],
  profile: ['내 정보', 'user'],
};

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

// 화면 폭을 다 쓰는 납작한 막대. 그림 아래에 이름을 적고, 고른 칸만 진하다.
// 레시피 추가는 탭이 아니라 홈의 "레시피 추가" 버튼에서 연다.
export default function TabBar({ state, emitter, navigateToTab }: Props) {
  const { bottom } = useSafeAreaInsets();
  const db = useSQLiteContext();
  // 키보드가 올라오면 막대가 입력칸과 버튼을 가리지 않게 숨긴다.
  const typing = useKeyboardShown();
  const { photo } = useProfile();
  useEffect(() => {
    getSettings(db).then(s => publishProfile({ name: s.name, photo: s.photo }));
  }, [db]);
  if (typing) return null;
  return (
    <View style={[styles.bar, { height: TAB_HEIGHT + bottom, paddingBottom: bottom }]}>
      {state.routes.map((route, n) => {
        const [label, icon] = TABS[route.name];
        const on = state.index === n;
        const color = on ? C.ink : C.idle;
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
              <Icon name={icon} size={25} weight={on && route.name === 'index' ? 'fill' : 'regular'} color={color} />
            )}
            <Text style={[styles.label, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 아래 막대, 타이머 줄, 휴대폰 아래 영역에 가리지 않게 목록 아래에 두는 여백 */
export function useTabSpace(): number {
  const { bottom } = useSafeAreaInsets();
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  return bottom + TAB_HEIGHT + 24 + (timers.length ? STRIP_SPACE : 0);
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  photo: { width: 25, height: 25, borderRadius: 13, backgroundColor: C.band },
  photoOn: { borderWidth: 2, borderColor: C.ink },
  label: { fontSize: FS.micro, fontFamily: F.sb },
});

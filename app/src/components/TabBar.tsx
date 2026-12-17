import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';

const TABS = {
  index: ['홈', 'home'],
  favorites: ['즐겨찾기', 'heart'],
  shopping: ['장보기', 'bag'],
  settings: ['설정', 'settings'],
} as const;

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

// 화면 위에 떠 있는 둥근 막대. 고른 것만 속이 찬 그림이다.
export default function TabBar({ state, emitter, navigateToTab }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { bottom: bottom + 12 }]}>
      {state.routes.map((route, n) => {
        const [label, icon] = TABS[route.name as keyof typeof TABS];
        const on = state.index === n;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && styles.on]}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !event.defaultPrevented) navigateToTab(route.key);
            }}
          >
            <Ionicons name={on ? icon : `${icon}-outline`} size={24} color={on ? C.acc : C.ink} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** 떠 있는 막대에 가리지 않게 목록 아래에 두는 여백 */
export const TAB_SPACE = 100;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 20, right: 20, height: 60, borderRadius: 30, paddingHorizontal: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.bg, elevation: 8,
  },
  tab: { height: 46, paddingHorizontal: 22, borderRadius: 23, justifyContent: 'center' },
  on: { backgroundColor: C.accSoft },
});

import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router';
import { C, F } from '../../theme';

const TABS = [
  ['index', '홈', 'home'],
  ['favorites', '즐겨찾기', 'heart'],
  ['shopping', '장보기', 'shopping-bag'],
  ['settings', '설정', 'sliders'],
] as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.acc,
        tabBarInactiveTintColor: C.sub,
        tabBarLabelStyle: { fontFamily: F.sb, fontSize: 11 },
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.line, elevation: 0 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      {TABS.map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ color }) => <Feather name={icon} size={22} color={color as string} /> }}
        />
      ))}
    </Tabs>
  );
}

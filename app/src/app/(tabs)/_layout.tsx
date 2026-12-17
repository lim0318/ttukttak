import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { C, F } from '../../theme';

const TABS = [
  ['index', '홈', 'home'],
  ['favorites', '즐겨찾기', 'heart'],
  ['shopping', '장보기', 'bag'],
  ['settings', '설정', 'settings'],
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
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? icon : `${icon}-outline`} size={23} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

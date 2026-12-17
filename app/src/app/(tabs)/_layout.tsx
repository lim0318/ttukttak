import { Tabs } from 'expo-router';
import TabBar from '../../components/TabBar';
import { C } from '../../theme';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={props => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="favorites" />
      <Tabs.Screen name="shopping" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

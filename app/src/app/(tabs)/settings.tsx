import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Chips from '../../components/Chips';
import { TAB_SPACE } from '../../components/TabBar';
import TopBar from '../../components/TopBar';
import { getSettings, setSetting, type Settings } from '../../db/meta';
import { C, F } from '../../theme';

const SIZES = { 보통: 1, 크게: 1.15, '아주 크게': 1.3 } as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [settings, setLocal] = useState<Settings | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSettings(db).then(setLocal);
    }, [db]),
  );

  if (!settings) return null;

  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setLocal({ ...settings, [key]: value });
    setSetting(db, key, value);
  };
  const size = Object.entries(SIZES).find(([, v]) => v === settings.fontScale)?.[0] ?? '보통';

  const toggle = (label: string, key: 'autoLoop' | 'keepAwake') => (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={settings[key]}
        onValueChange={value => change(key, value)}
        trackColor={{ true: C.acc, false: C.line }}
        thumbColor={C.bg}
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <TopBar title="설정" />
      <ScrollView contentContainerStyle={styles.content}>
        {toggle('단계 영상 반복', 'autoLoop')}
        {toggle('요리 중 화면 켜 두기', 'keepAwake')}
        <View style={styles.block}>
          <Text style={styles.label}>요리 화면 글자 크기</Text>
          <Chips
            options={Object.keys(SIZES)}
            selected={size}
            onSelect={name => change('fontScale', SIZES[name as keyof typeof SIZES])}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>버전</Text>
          <Text style={styles.value}>{Constants.expoConfig?.version}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, paddingBottom: TAB_SPACE },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.line },
  block: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  label: { fontSize: 16, fontFamily: F.r, color: C.ink },
  value: { fontSize: 16, fontFamily: F.r, color: C.sub },
});

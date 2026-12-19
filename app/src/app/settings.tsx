import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { whoami } from '../api/admin';
import { signOutAll } from '../api/auth';
import TopBar from '../components/TopBar';
import Card from '../components/Card';
import Chips from '../components/Chips';
import { getSettings, setSetting, type Settings } from '../db/meta';
import { C, F, FS } from '../theme';

const SIZES = { '아주 작게': 0.8, 작게: 0.9, 보통: 1, 크게: 1.15, '아주 크게': 1.3 } as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const taps = useRef({ n: 0, at: 0 });
  // 버전을 7번 연속으로 누르면 운영 화면이 열린다. 운영자 계정이 아니면 열리지 않는다.
  const versionTap = async () => {
    const now = Date.now();
    taps.current = { n: now - taps.current.at < 1500 ? taps.current.n + 1 : 1, at: now };
    if (taps.current.n < 7) return;
    taps.current.n = 0;
    const me = await whoami();
    if (me?.admin) router.push('/admin');
    else if (me) Alert.alert('운영 권한이 없어요', `계정 번호\n${me.uid}`);
  };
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
      <TopBar back title="설정" />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
        {toggle('요리 단계 영상 반복', 'autoLoop')}
        {toggle('요리 중 화면 켜 두기', 'keepAwake')}
        <View style={styles.block}>
          <Text style={styles.label}>요리 화면 글자 크기</Text>
          <Chips
            wrap
            options={Object.keys(SIZES)}
            selected={size}
            onSelect={name => change('fontScale', SIZES[name as keyof typeof SIZES])}
          />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="버전" style={styles.row} onPress={versionTap}>
          <Text style={styles.label}>버전</Text>
          <Text style={styles.value}>{Constants.expoConfig?.version}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="로그아웃"
          style={styles.row}
          onPress={() =>
            Alert.alert('로그아웃할까요?', '레시피와 냉장고는 이 폰에 그대로 남아요.', [
              { text: '취소', style: 'cancel' },
              { text: '로그아웃', style: 'destructive', onPress: () => signOutAll() },
            ])
          }
        >
          <Text style={styles.label}>로그아웃</Text>
        </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.line },
  block: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  label: { fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  value: { fontSize: FS.lead, fontFamily: F.r, color: C.sub },
});

import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { resetAdmin, useIsAdmin } from '../api/admin';
import { signOutAll } from '../api/auth';
import TopBar from '../components/TopBar';
import Card from '../components/Card';
import Chips from '../components/Chips';
import { showConfirm } from '../components/dialogs';
import Icon, { type IconName } from '../components/Icon';
import { getSettings, setSetting, type Settings } from '../db/meta';
import { C, F, FS } from '../theme';

const SIZES = { '아주 작게': 0.8, 작게: 0.9, 보통: 1, 크게: 1.15, '아주 크게': 1.3 } as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const isAdmin = useIsAdmin();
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

  const toggle = (label: string, key: 'autoLoop' | 'keepAwake', icon: IconName) => (
    <View style={styles.row}>
      <Icon name={icon} size={22} color={C.icon} />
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
        {isAdmin && (
          <Pressable accessibilityRole="button" accessibilityLabel="운영" style={styles.row} onPress={() => router.push('/admin')}>
            <Icon name="gear" size={22} color={C.icon} />
            <Text style={styles.label}>운영</Text>
            <Icon name="next" size={18} color={C.sub} />
          </Pressable>
        )}
        {toggle('요리 단계 영상 반복', 'autoLoop', 'repeat')}
        {toggle('요리 중 화면 켜 두기', 'keepAwake', 'sun')}
        <View style={styles.block}>
          <View style={styles.titleRow}>
            <Icon name="textsize" size={22} color={C.icon} />
            <Text style={styles.label}>요리 화면 글자 크기</Text>
          </View>
          <Chips
            wrap
            options={Object.keys(SIZES)}
            selected={size}
            onSelect={name => change('fontScale', SIZES[name as keyof typeof SIZES])}
          />
        </View>
        <View style={styles.row}>
          <Icon name="info" size={22} color={C.icon} />
          <Text style={styles.label}>버전</Text>
          <Text style={styles.value}>{Constants.expoConfig?.version}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="로그아웃"
          style={styles.row}
          onPress={() =>
            showConfirm({
              icon: 'signout',
              title: '로그아웃할까요?',
              message: '레시피와 냉장고는 이 폰에 그대로 남아요.',
              confirmLabel: '로그아웃',
              danger: true,
              onConfirm: () => {
                resetAdmin();
                signOutAll();
              },
            })
          }
        >
          <Icon name="signout" size={22} color={C.danger} />
          <Text style={[styles.label, styles.logout]}>로그아웃</Text>
        </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.line },
  block: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  label: { flex: 1, fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  logout: { color: C.danger },
  value: { fontSize: FS.lead, fontFamily: F.r, color: C.sub },
});

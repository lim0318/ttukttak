import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { resetAdmin, useIsAdmin } from '../api/admin';
import { signOutAll } from '../api/auth';
import { showConfirm, showSnack } from '../components/dialogs';
import { deleteAccount } from '../flow/account';
import Icon, { type IconName } from '../components/Icon';
import { getSettings, setSetting, type Settings } from '../db/meta';
import { C, F, FS, R, fz } from '../theme';
import { Press } from '../components/motion';

const SIZES = { 최소: 0.8, 작게: 0.9, 보통: 1, 크게: 1.15, 최대: 1.3 } as const;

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
        trackColor={{ true: C.ink, false: C.grip }}
        thumbColor={C.bg}
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.box}>
          {toggle('요리 단계 영상 반복', 'autoLoop', 'repeat')}
          {toggle('요리 중 화면 켜 두기', 'keepAwake', 'sun')}
        </View>
        <View style={styles.box}>
          <View style={styles.titleRow}>
            <Icon name="textsize" size={22} color={C.icon} />
            <Text style={styles.label}>요리 화면 글자 크기</Text>
          </View>
          <Text style={[styles.preview, { fontSize: fz(17) * settings.fontScale, lineHeight: fz(26) * settings.fontScale }]}>두부는 적당한 크기로 썬다.</Text>
          <View style={styles.sizes}>
            {Object.keys(SIZES).map(name => (
              <Press
                key={name}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: name === size }}
                style={[styles.size, name === size && styles.sizeOn]}
                onPress={() => change('fontScale', SIZES[name as keyof typeof SIZES])}
              >
                <Text style={[styles.sizeText, name === size && styles.sizeTextOn]} maxFontSizeMultiplier={1.2}>{name}</Text>
              </Press>
            ))}
          </View>
        </View>
        <View style={styles.box}>
          {isAdmin && (
            <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel="운영" style={styles.row} onPress={() => router.push('/admin')}>
              <Icon name="gear" size={22} color={C.icon} />
              <Text style={styles.label}>운영</Text>
              <Icon name="next" size={18} color={C.sub} />
            </Press>
          )}
          <View style={styles.row}>
            <Icon name="info" size={22} color={C.icon} />
            <Text style={styles.label}>버전</Text>
            <Text style={styles.value}>{Constants.expoConfig?.version}</Text>
          </View>
          {/* 글꼴 사용 조건이 출처 표기다. */}
          <View style={styles.row}>
            <Icon name="info" size={22} color={C.icon} />
            <Text style={styles.label}>글꼴</Text>
            <Text style={styles.value}>학교안심 나드리 (KERIS)</Text>
          </View>
          <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel="사용법 다시 보기" style={styles.row} onPress={() => router.push('/guide')}>
            <Icon name="sparkle" size={22} color={C.icon} />
            <Text style={styles.label}>사용법 다시 보기</Text>
            <Icon name="next" size={18} color={C.sub} />
          </Press>
          <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel="개인정보 처리방침" style={styles.row} onPress={() => router.push('/privacy')}>
            <Icon name="info" size={22} color={C.icon} />
            <Text style={styles.label}>개인정보 처리방침</Text>
            <Icon name="next" size={18} color={C.sub} />
          </Press>
          <Press scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel="로그아웃"
            style={styles.row}
            onPress={() =>
              showConfirm({
                title: '로그아웃할까요?',
                message: '레시피와 냉장고는 휴대폰에 그대로 남아요.',
                confirmLabel: '로그아웃',
                onConfirm: () => {
                  resetAdmin();
                  signOutAll();
                },
              })
            }
          >
            <Icon name="signout" size={22} color={C.danger} />
            <Text style={[styles.label, styles.logout]}>로그아웃</Text>
          </Press>
          <Press scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel="계정 삭제"
            style={styles.row}
            onPress={() =>
              showConfirm({
                title: '계정을 삭제할까요?',
                message: '후기, 별점, 프로필과 이 휴대폰의 레시피, 냉장고, 달력까지 모두 지워져요. 되돌릴 수 없어요.',
                confirmLabel: '삭제',
                danger: true,
                onConfirm: () =>
                  void deleteAccount(db).then(ok => showSnack(ok ? '계정을 삭제했어요' : '삭제하지 못했어요. 인터넷 연결을 확인해 주세요.')),
              })
            }
          >
            <Icon name="trash" size={22} color={C.sub} />
            <Text style={[styles.label, styles.gone]}>계정 삭제</Text>
          </Press>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 12, paddingBottom: 32, paddingHorizontal: 12, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  label: { flex: 1, fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logout: { color: C.danger },
  gone: { color: C.sub },
  preview: { marginTop: 10, marginBottom: 14, fontFamily: F.r, color: C.icon },
  box: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: R.xl, backgroundColor: C.group },
  sizes: { flexDirection: 'row', padding: 4, marginBottom: 8, borderRadius: R.pill, backgroundColor: C.soft },
  size: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: R.pill },
  sizeOn: { backgroundColor: C.bg, elevation: 1 },
  sizeText: { fontSize: FS.body - 1, fontFamily: F.b, color: C.sub },
  sizeTextOn: { color: C.ink },
  value: { fontSize: FS.lead, fontFamily: F.r, color: C.sub },
});

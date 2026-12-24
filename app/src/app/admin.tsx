import * as Clipboard from 'expo-clipboard';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { adminCorrections, adminQueue, adminStats, type AdminStats, type QueueItem } from '../api/admin';
import Button from '../components/Button';
import Card from '../components/Card';
import { showSnack } from '../components/dialogs';
import Icon from '../components/Icon';
import Segmented from '../components/Segmented';
import Tag from '../components/Tag';
import { C, F, FS, R, S, thumb } from '../theme';
import { Press } from '../components/motion';

const TABS = ['확인 대기', '확인됨', '신고', '현황'] as const;
const won = (n: number) => `₩${n.toLocaleString('ko-KR')}`;
const DAY_CAP = 1000;
const MONTH_CAP = 10000;

function Meter({ value, cap }: { value: number; cap: number }) {
  return (
    <View style={styles.meter}>
      <View style={[styles.meterFill, { width: `${Math.min(100, Math.round((value / cap) * 100))}%` }]} />
    </View>
  );
}

function Stat({ label, value, cap, second }: { label: string; value: string; cap?: { value: number; cap: number }; second?: boolean }) {
  return (
    <View style={[styles.stat, second && styles.statSecond]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {cap ? <Meter value={cap.value} cap={cap.cap} /> : null}
    </View>
  );
}

// 운영 화면: 확인 대기 목록, 신고, 현황. 운영자 계정에서만 서버가 응답한다.
export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>('확인 대기');
  // queue 가 undefined 면 받는 중, null 이면 못 받은 것이다("확인할 것이 없어요"와 구별한다).
  const [queue, setQueue] = useState<QueueItem[] | null | undefined>(undefined);
  const [stats, setStats] = useState<AdminStats | null>(null);

  const load = useCallback(() => {
    adminQueue().then(q => setQueue(q ?? null));
    adminStats().then(s => setStats(s ?? null));
  }, []);
  useFocusEffect(load);
  const retry = () => {
    setQueue(undefined);
    load();
  };

  const pending = (queue ?? []).filter(i => !i.verified);
  const verified = (queue ?? []).filter(i => i.verified);
  const reported = (queue ?? []).filter(i => i.reports > 0);
  const list = tab === '신고' ? reported : tab === '확인됨' ? verified : pending;
  const counts = { '확인 대기': pending.length, 확인됨: verified.length, 신고: reported.length };

  const copyCorrections = async () => {
    const all = await adminCorrections();
    if (!all) return showSnack('받지 못했어요');
    await Clipboard.setStringAsync(JSON.stringify(all));
    showSnack(`교정 자료 ${all.length}개를 복사했어요`);
  };

  const empty = tab === '신고' ? '받은 신고가 없어요.' : tab === '확인됨' ? '확인됨으로 표시한 레시피가 없어요.' : '확인할 레시피가 없어요.';

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: '운영',
          headerTitleAlign: 'center',
          headerRight: () => (
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="레시피 넣기" hitSlop={10} onPress={() => router.push('/admin/import')}>
              <Icon name="plus" size={26} weight="bold" color={C.ink} />
            </Press>
          ),
        }}
      />
      <Segmented options={TABS} selected={tab} onSelect={t => setTab(t as (typeof TABS)[number])} counts={queue ? counts : undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        {tab !== '현황' && queue === undefined && <ActivityIndicator style={styles.wait} color={C.ink} />}
        {tab !== '현황' && queue === null && (
          <View style={styles.failed}>
            <Text style={styles.failedText}>목록을 받지 못했어요.</Text>
            <Button title="다시 시도" kind="sub" onPress={retry} />
          </View>
        )}
        {tab !== '현황' && !!list.length && (
          <View style={styles.list}>
          {list.map(i => (
            <Press scaleTo={0.98} key={i.videoId} accessibilityRole="button" accessibilityLabel={i.title} style={styles.item} onPress={() => router.push(`/admin/${i.videoId}`)}>
              <Image accessibilityIgnoresInvertColors source={{ uri: thumb(i.videoId) }} style={styles.photo} />
              <View style={styles.info}>
                <Text numberOfLines={2} style={styles.name}>{i.title}</Text>
                <Text numberOfLines={1} style={styles.sub}>{i.channel}</Text>
                <Text numberOfLines={1} style={styles.sub}>{`${i.ratingCount ? `★${i.ratingAvg.toFixed(1)}` : '평가 없음'} · 담은 ${i.saves}`}</Text>
                {(i.reports > 0 || tab === '신고') && (
                  <View style={styles.tags}>
                    {i.reports > 0 && <Tag label={`신고 ${i.reports}`} tone="warn" />}
                    {tab === '신고' && <Tag label={i.verified ? '확인됨' : '확인 전'} tone={i.verified ? 'good' : 'plain'} />}
                  </View>
                )}
              </View>
            </Press>
          ))}
          </View>
        )}
        {tab !== '현황' && queue && list.length === 0 && <Text style={styles.empty}>{empty}</Text>}
        {tab === '확인 대기' && !!list.length && <Text style={styles.note}>신고된 것 먼저, 그다음 별점·담은 수가 높은 순이에요.</Text>}
        {tab === '현황' && stats && (
          <>
            <View style={styles.strip}>
              <View style={[styles.stats, styles.statsTop]}>
                <Stat label="오늘 지출" value={won(stats.dayKrw)} cap={{ value: stats.dayKrw, cap: DAY_CAP }} />
                <Stat second label="이번 달 지출" value={won(stats.monthKrw)} cap={{ value: stats.monthKrw, cap: MONTH_CAP }} />
              </View>
              <View style={styles.stats}>
                <Stat label="저장된 영상" value={`${stats.videos}개`} />
                <Stat second label="담은 수 합계" value={`${stats.saves}`} />
              </View>
            </View>
            <Text style={styles.cap}>{`하루 한도 ${won(DAY_CAP)} · 한 달 한도 ${won(MONTH_CAP)}`}</Text>
            <Card plain title={`사전에 없는 재료 ${stats.unknownIngredients.length}개`} style={styles.card}>
              {stats.unknownIngredients.length ? (
                <View style={styles.tags}>
                  {stats.unknownIngredients.map(n => (
                    <Tag key={n} label={n} />
                  ))}
                </View>
              ) : (
                <Text style={styles.sub}>없어요.</Text>
              )}
            </Card>
          </>
        )}
        {tab === '현황' && (
          <Card plain title="분석 정확도" style={styles.card}>
            <Text style={styles.sub}>처음 분석과 수정 결과를 복사해요.</Text>
            <Button title="교정 자료 복사" kind="sub" onPress={copyCorrections} style={styles.copy} />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 4, paddingBottom: 32, gap: 10 },
  failed: { alignItems: 'center', gap: 16, paddingVertical: 48, paddingHorizontal: 20 },
  failedText: { textAlign: 'center', fontSize: FS.body, fontFamily: F.r, color: C.sub },
  list: { marginHorizontal: S.page },
  wait: { marginTop: 30 },
  item: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  photo: { width: 96, height: 64, borderRadius: R.sm, backgroundColor: C.band },
  info: { flex: 1, gap: 3 },
  name: { fontSize: FS.body, lineHeight: 20, fontFamily: F.b, color: C.ink },
  sub: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  empty: { paddingVertical: 40, textAlign: 'center', fontSize: FS.body, fontFamily: F.r, color: C.sub },
  note: { marginHorizontal: S.page, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  // 상자 대신 가는 선으로만 나눈다.
  strip: { marginHorizontal: S.page, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  stats: { flexDirection: 'row' },
  statsTop: { borderBottomWidth: 1, borderBottomColor: C.line },
  stat: { flex: 1, paddingVertical: 14 },
  statSecond: { paddingLeft: 16, borderLeftWidth: 1, borderLeftColor: C.line },
  statLabel: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  statValue: { marginTop: 2, marginBottom: 8, fontSize: FS.title, fontFamily: F.b, color: C.ink },
  meter: { height: 6, borderRadius: 3, backgroundColor: C.line },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: C.acc },
  cap: { marginHorizontal: S.page, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  card: { marginBottom: 0 },
  copy: { marginTop: 10 },
});

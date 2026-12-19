import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { adminCorrections, adminQueue, adminStats, type AdminStats, type QueueItem } from '../api/admin';
import Button from '../components/Button';
import Chip from '../components/Chip';
import Card from '../components/Card';
import { C, F, FS, R, S } from '../theme';

const TABS = ['확인 대기', '확인됨', '신고', '현황'] as const;
const won = (n: number) => `₩${n.toLocaleString('ko-KR')}`;

// 운영 화면: 확인 대기 목록, 신고, 현황. 운영자 계정에서만 서버가 응답한다.
export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>('확인 대기');
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [copied, setCopied] = useState('');
  const [stats, setStats] = useState<AdminStats | null>(null);

  useFocusEffect(
    useCallback(() => {
      adminQueue().then(q => setQueue(q ?? []));
      adminStats().then(s => setStats(s ?? null));
    }, []),
  );

  const pending = (queue ?? []).filter(i => !i.verified);
  const verified = (queue ?? []).filter(i => i.verified);
  const copyCorrections = async () => {
    const list = await adminCorrections();
    if (!list) return setCopied('받지 못했어요.');
    await Clipboard.setStringAsync(JSON.stringify(list));
    setCopied(`교정 자료 ${list.length}개를 복사했어요.`);
  };
  const reported = (queue ?? []).filter(i => i.reports > 0);
  const list = tab === '신고' ? reported : tab === '확인됨' ? verified : pending;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: '운영', headerTitleAlign: 'center' }} />
      <View style={styles.addRow}>
        <Button title="+ 레시피 넣기" kind="sub" onPress={() => router.push('/admin/import')} />
      </View>
      <View style={styles.tabs}>
        {TABS.map(t => (
          <Chip key={t} label={t === '확인 대기' ? `확인 대기 ${pending.length}` : t === '확인됨' ? `확인됨 ${verified.length}` : t === '신고' ? `신고 ${reported.length}` : t} on={t === tab} onPress={() => setTab(t)} />
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {tab !== '현황' && !queue && <ActivityIndicator style={styles.wait} color={C.ink} />}
        {tab !== '현황' &&
          list.map(i => (
            <Pressable key={i.videoId} accessibilityRole="button" accessibilityLabel={i.title} style={styles.item} onPress={() => router.push(`/admin/${i.videoId}`)}>
              <Text style={styles.name}>
                {i.title}
                {i.reports > 0 ? <Text style={styles.report}>{`  신고 ${i.reports}`}</Text> : null}
              </Text>
              <Text style={styles.sub}>{`${i.ratingCount ? `★${i.ratingAvg.toFixed(1)}` : '평가 없음'} · 담은 ${i.saves}`}</Text>
            </Pressable>
          ))}
        {tab !== '현황' && queue && list.length === 0 && <Text style={styles.sub}>{tab === '신고' ? '받은 신고가 없어요.' : tab === '확인됨' ? '확인됨으로 표시한 레시피가 없어요.' : '확인할 레시피가 없어요.'}</Text>}
        {tab === '확인 대기' && !!list.length && <Text style={styles.note}>신고된 것 먼저, 그다음 별점·담은 수가 높은 순이에요.</Text>}
        {tab === '현황' && stats && (
          <Card>
            <Text style={styles.row}>{`오늘 지출 ${won(stats.dayKrw)} / ₩1,000`}</Text>
            <Text style={styles.row}>{`이번 달 지출 ${won(stats.monthKrw)} / ₩10,000`}</Text>
            <Text style={styles.row}>{`저장된 영상 ${stats.videos}개 · 담은 수 합계 ${stats.saves}`}</Text>
            <Text style={styles.row}>{`사전에 없는 재료 ${stats.unknownIngredients.length}개`}</Text>
            {!!stats.unknownIngredients.length && <Text style={styles.sub}>{stats.unknownIngredients.join(' · ')}</Text>}
          </Card>
        )}
        {tab === '현황' && (
          <>
            <Button title="교정 자료 복사" kind="sub" onPress={copyCorrections} />
            <Text style={styles.sub}>{copied || '운영자가 확인·수정한 레시피의 처음 결과와 최종 결과를 복사해요. 분석 정확도를 재는 데 쓰여요.'}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  addRow: { paddingHorizontal: S.page, paddingTop: 8 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: S.page, paddingVertical: 8 },
  content: { paddingHorizontal: S.page, paddingBottom: 32, gap: 8 },
  wait: { marginTop: 30 },
  item: { padding: 14, borderRadius: R.md, backgroundColor: C.bg, gap: 3 },
  name: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  report: { fontSize: FS.caption, fontFamily: F.b, color: C.danger },
  sub: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub, marginTop: 4 },
  row: { paddingVertical: 6, fontSize: FS.body, fontFamily: F.r, color: C.ink },
});

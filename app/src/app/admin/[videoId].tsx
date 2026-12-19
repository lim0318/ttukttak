import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { adminDetail, adminEdit, adminRemove, adminVerify, type Detail } from '../../api/admin';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { deleteRecipe } from '../../db/recipes';
import { C, F, FS, R, S } from '../../theme';

type Draft = { dishName: string; ingredients: { name: string; amount?: string }[]; steps: { text: string; startSec: string; endSec: string }[] };
// 5초보다 짧거나 앞 단계와 많이 겹치면 Gemini 가 구간을 잘못 나눈 것일 수 있다.
const suspect = (steps: { startSec: string; endSec: string }[], n: number) => {
  const start = whole(steps[n].startSec);
  const end = whole(steps[n].endSec);
  return end - start < 5 || (n > 0 && start < whole(steps[n - 1].endSec) - 2);
};
const whole = (s: string): number => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

// 운영자가 레시피 하나를 보고, 고치고, 확인됨으로 표시하거나 서버에서 지운다.
export default function AdminDetail() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const [d, setD] = useState<Detail | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [note, setNote] = useState('');

  const load = () =>
    adminDetail(videoId).then(r => {
      setD(r ?? null);
      if (r?.recipe) setDraft({ dishName: r.recipe.dishName ?? r.title, ingredients: r.recipe.ingredients, steps: r.recipe.steps.map(s => ({ text: s.text, startSec: String(s.startSec), endSec: String(s.endSec) })) });
    });
  useEffect(() => {
    load();
  }, [videoId]);

  if (!d || !draft) return <Text style={styles.sub}>불러오는 중…</Text>;

  const done = (text: string) => {
    setNote(text);
    load();
  };
  const verify = async () => done((await adminVerify(videoId, !d.verified)) ? (d.verified ? '확인 표시를 내렸어요.' : '확인됨으로 표시했어요.') : '실패했어요.');
  const save = async () => {
    const bad = draft.steps.findIndex(s => !(whole(s.startSec) < whole(s.endSec)) || whole(s.endSec) > (d.recipe!.durationSec ?? Infinity));
    if (bad >= 0) return setNote(`${bad + 1}단계의 시작·끝 시간이 맞지 않아요. 시작은 끝보다 작아야 하고, 끝은 영상 길이(${d.recipe!.durationSec ?? '?'}초) 안이어야 해요.`);
    const r = await adminEdit(videoId, {
      dishName: draft.dishName,
      ingredients: draft.ingredients,
      steps: d.recipe!.steps.map((s, n) => ({ ...s, text: draft.steps[n].text, startSec: whole(draft.steps[n].startSec), endSec: whole(draft.steps[n].endSec) })),
    });
    done(r === 'ok' ? '고쳤어요.' : '저장하지 못했어요. 비어 있는 칸이 있는지 확인해 주세요.');
  };
  const remove = () =>
    Alert.alert('서버에서 지울까요?', '사용자 폰에 있는 복사본은 그대로예요.', [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: async () => ((await adminRemove(videoId)) ? router.back() : setNote('실패했어요.')) },
    ]);
  // 지우고 운영자 폰에서 다시 가져온다. 새 분석이라 운영자 계정의 하루 횟수와 비용이 든다.
  const reanalyze = () =>
    Alert.alert('다시 분석할까요?', '서버의 레시피와 이 폰에 저장된 복사본을 지우고 새로 가져와요. 후기와 요리 상태도 함께 지워져요. 분석 비용이 들어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '다시 분석',
        onPress: async () => {
          if (!(await adminRemove(videoId))) return setNote('실패했어요.');
          // 이 폰에 저장된 복사본이 남아 있으면 앱이 새로 가져오지 않고 옛 것을 그대로 쓴다.
          await deleteRecipe(db, videoId);
          router.replace(`/analyze/${videoId}`);
        },
      },
    ]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: d.title, headerTitleAlign: 'center' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.sub}>{`${d.channel} · ${d.verified ? '확인됨' : '확인 전'} · 담은 ${d.saves}${d.ratingCount ? ` · ★${d.ratingAvg.toFixed(1)} (${d.ratingCount}명)` : ''}`}</Text>
        {!!note && <Text style={styles.note}>{note}</Text>}
        <Card title={`신고 ${d.reportCount}건`}>
          {d.reports.length === 0 && <Text style={styles.sub}>받은 신고가 없어요.</Text>}
          {d.reports.map((r, n) => (
            <Text key={n} style={styles.report}>{`· ${r}`}</Text>
          ))}
        </Card>
        <Button title="원본 영상과 비교하며 보기" kind="sub" onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)} style={styles.btn} />
        <Card title="고치기">
          <TextInput style={styles.input} value={draft.dishName} onChangeText={dishName => setDraft({ ...draft, dishName })} />
          {draft.ingredients.map((i, n) => (
            <View key={n} style={styles.pair}>
              <TextInput style={[styles.input, styles.name]} value={i.name} onChangeText={name => setDraft({ ...draft, ingredients: draft.ingredients.map((x, k) => (k === n ? { ...x, name } : x)) })} />
              <TextInput style={[styles.input, styles.flex]} multiline value={i.amount ?? ''} onChangeText={amount => setDraft({ ...draft, ingredients: draft.ingredients.map((x, k) => (k === n ? { ...x, amount } : x)) })} />
            </View>
          ))}
          {draft.steps.map((s, n) => (
            <View key={n}>
              <TextInput style={styles.input} multiline value={s.text} onChangeText={text => setDraft({ ...draft, steps: draft.steps.map((x, k) => (k === n ? { ...x, text } : x)) })} />
              <View style={styles.pair}>
                <Text style={styles.label}>{`${n + 1}단계 시작`}</Text>
                <TextInput style={[styles.input, styles.time]} keyboardType="number-pad" value={s.startSec} onChangeText={startSec => setDraft({ ...draft, steps: draft.steps.map((x, k) => (k === n ? { ...x, startSec } : x)) })} />
                <Text style={styles.label}>끝</Text>
                <TextInput style={[styles.input, styles.time]} keyboardType="number-pad" value={s.endSec} onChangeText={endSec => setDraft({ ...draft, steps: draft.steps.map((x, k) => (k === n ? { ...x, endSec } : x)) })} />
                {suspect(draft.steps, n) && <Text style={styles.warn}>구간 확인</Text>}
                <Text style={styles.link} accessibilityRole="button" onPress={() => Linking.openURL(`https://youtu.be/${videoId}?t=${whole(s.startSec) || 0}`)}>이 장면 보기</Text>
              </View>
            </View>
          ))}
          <Button title="고친 내용 저장" onPress={save} style={styles.btn} />
        </Card>
        <Button title={d.verified ? '확인 표시 내리기' : '확인됨으로 표시'} onPress={verify} style={styles.btn} />
        <Button title="다시 분석" kind="sub" onPress={reanalyze} style={styles.btn} />
        <Button title="서버에서 삭제" kind="sub" onPress={remove} style={styles.btn} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingBottom: 40, gap: 6 },
  sub: { paddingHorizontal: S.page, paddingTop: 8, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  note: { paddingHorizontal: S.page, fontSize: FS.body, fontFamily: F.sb, color: C.acc },
  report: { paddingVertical: 4, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  btn: { marginHorizontal: S.page, marginTop: 8 },
  input: { marginBottom: 6, padding: 10, borderWidth: 1, borderColor: C.line, borderRadius: R.sm, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  pair: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  label: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  time: { width: 64, textAlign: 'center' },
  warn: { fontSize: FS.caption, fontFamily: F.b, color: C.danger },
  link: { fontSize: FS.caption, fontFamily: F.b, color: C.acc, paddingVertical: 8, marginBottom: 6 },
  name: { width: 100 },
  flex: { flex: 1 },
});

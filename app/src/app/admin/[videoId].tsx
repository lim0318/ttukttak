import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { adminDetail, adminEdit, adminRemove, adminVerify, type Detail } from '../../api/admin';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { showConfirm, showInfo, showMenu, showSnack } from '../../components/dialogs';
import IconButton from '../../components/IconButton';
import Tag from '../../components/Tag';
import { deleteRecipe } from '../../db/recipes';
import { C, F, FS, R, S, thumb } from '../../theme';
import MultilineInput from '../../components/MultilineInput';

type Draft = { dishName: string; ingredients: { name: string; amount?: string }[]; steps: { text: string; startSec: string; endSec: string }[] };
const whole = (s: string): number => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
// 5초보다 짧거나 앞 단계와 많이 겹치면 Gemini 가 구간을 잘못 나눈 것일 수 있다.
const suspect = (steps: { startSec: string; endSec: string }[], n: number) => {
  const start = whole(steps[n].startSec);
  const end = whole(steps[n].endSec);
  return end - start < 5 || (n > 0 && start < whole(steps[n - 1].endSec) - 2);
};
const draftOf = (r: NonNullable<Detail['recipe']>, title: string): Draft => ({
  dishName: r.dishName ?? title,
  ingredients: r.ingredients,
  steps: r.steps.map(s => ({ text: s.text, startSec: String(s.startSec), endSec: String(s.endSec) })),
});

// 운영자가 레시피 하나를 보고, 고치고, 확인됨으로 표시하거나 서버에서 지운다.
export default function AdminDetail() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const [d, setD] = useState<Detail | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  // 서버에서 받은 그대로의 모양. 고친 곳이 있는지 비교하는 데 쓴다.
  const [saved, setSaved] = useState('');

  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    return adminDetail(videoId).then(r => {
      setD(r ?? null);
      setFailed(!r?.recipe);
      if (r?.recipe) {
        const next = draftOf(r.recipe, r.title);
        setDraft(next);
        setSaved(JSON.stringify(next));
      }
    });
  };
  useEffect(() => {
    load();
  }, [videoId]);

  if (!d || !draft)
    return failed ? (
      <View style={styles.failed}>
        <Text style={styles.loading}>불러오지 못했어요.</Text>
        <Button title="다시 시도" kind="sub" onPress={load} />
      </View>
    ) : (
      <Text style={styles.loading}>불러오는 중…</Text>
    );
  const dirty = JSON.stringify(draft) !== saved;

  const done = (text: string) => {
    showSnack(text);
    load();
  };
  const verify = async () => done((await adminVerify(videoId, !d.verified)) ? (d.verified ? '확인 표시를 내렸어요' : '확인됨으로 표시했어요') : '실패했어요');
  const save = async () => {
    const bad = draft.steps.findIndex(s => !(whole(s.startSec) < whole(s.endSec)) || whole(s.endSec) > (d.recipe!.durationSec ?? Infinity));
    // 긴 안내는 지나가는 스낵바 대신 닫을 때까지 남는 창으로 띄운다.
    if (bad >= 0) return showInfo({ title: `${bad + 1}단계의 시간이 맞지 않아요`, message: `끝은 시작 뒤, ${d.recipe!.durationSec ?? '?'}초 안이어야 해요.` });
    const r = await adminEdit(videoId, {
      dishName: draft.dishName,
      ingredients: draft.ingredients,
      steps: d.recipe!.steps.map((s, n) => ({ ...s, text: draft.steps[n].text, startSec: whole(draft.steps[n].startSec), endSec: whole(draft.steps[n].endSec) })),
    });
    done(r === 'ok' ? '수정했어요' : '저장 못 했어요. 빈 칸을 확인해 주세요.');
  };
  const remove = () =>
    showConfirm({
      title: '서버에서 삭제할까요?',
      message: '사용자 휴대폰에 있는 복사본은 그대로예요.',
      confirmLabel: '삭제',
      danger: true,
      onConfirm: async () => ((await adminRemove(videoId)) ? router.back() : showSnack('실패했어요')),
    });
  // 지우고 운영자 폰에서 다시 가져온다. 새 분석이라 운영자 계정의 하루 횟수와 비용이 든다.
  const reanalyze = () =>
    showConfirm({
      title: '다시 분석할까요?',
      message: '후기까지 삭제되고, 분석 비용이 들어요.',
      confirmLabel: '다시 분석',
      onConfirm: async () => {
        if (!(await adminRemove(videoId))) return showSnack('실패했어요');
        // 이 폰에 저장된 복사본이 남아 있으면 앱이 새로 가져오지 않고 옛 것을 그대로 쓴다.
        await deleteRecipe(db, videoId);
        router.replace(`/analyze/${videoId}`);
      },
    });
  const more = () =>
    showMenu({
      title: d.title,
      subtitle: d.channel,
      photo: thumb(videoId),
      items: [
        { label: '원본 영상 보기', icon: 'youtube', onPress: () => Linking.openURL(`https://youtu.be/${videoId}`) },
        { label: '다시 분석', icon: 'undo', onPress: reanalyze },
        { label: '서버에서 삭제', icon: 'trash', danger: true, onPress: remove },
      ],
    });

  const setStep = (n: number, patch: Partial<Draft['steps'][number]>) => setDraft({ ...draft, steps: draft.steps.map((x, k) => (k === n ? { ...x, ...patch } : x)) });
  const setIngredient = (n: number, patch: Partial<Draft['ingredients'][number]>) => setDraft({ ...draft, ingredients: draft.ingredients.map((x, k) => (k === n ? { ...x, ...patch } : x)) });

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: '', headerTitleAlign: 'center' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Image accessibilityIgnoresInvertColors source={{ uri: thumb(videoId) }} style={styles.photo} />
          <View style={styles.info}>
            <Text numberOfLines={2} style={styles.title}>{d.title}</Text>
            <Text numberOfLines={1} style={styles.sub}>{d.channel}</Text>
            <Text style={styles.sub}>{`담은 ${d.saves}${d.ratingCount ? ` · ★${d.ratingAvg.toFixed(1)} (${d.ratingCount}명)` : ''}`}</Text>
            <View style={styles.tags}>
              {d.reportCount > 0 && <Tag label={`신고 ${d.reportCount}`} tone="warn" />}
              <Tag label={d.verified ? '확인됨' : '확인 전'} tone={d.verified ? 'good' : 'plain'} />
            </View>
          </View>
        </View>

        {d.reports.length > 0 && (
          <Card plain title={`신고 ${d.reportCount}건`}>
            {d.reports.map((r, n) => (
              <Text key={n} style={styles.report}>{`· ${r}`}</Text>
            ))}
          </Card>
        )}

        <Card plain title="이름">
          <TextInput style={styles.input} value={draft.dishName} onChangeText={dishName => setDraft({ ...draft, dishName })} />
        </Card>

        <Card plain title="재료">
          {draft.ingredients.map((i, n) => (
            <View key={n} style={styles.pair}>
              <MultilineInput style={[styles.input, styles.ingName]} value={i.name} onChangeText={name => setIngredient(n, { name })} />
              <MultilineInput style={[styles.input, styles.flex]} value={i.amount ?? ''} onChangeText={amount => setIngredient(n, { amount })} />
            </View>
          ))}
        </Card>

        {draft.steps.map((s, n) => (
          <Card plain key={n} title={`${n + 1}단계`} note={suspect(draft.steps, n) ? '구간 확인' : undefined} style={suspect(draft.steps, n) ? styles.suspect : undefined}>
            <MultilineInput style={styles.input} value={s.text} onChangeText={text => setStep(n, { text })} />
            <View style={styles.times}>
              <Text style={styles.label}>시작</Text>
              <TextInput style={[styles.input, styles.time]} keyboardType="number-pad" value={s.startSec} onChangeText={startSec => setStep(n, { startSec })} />
              <Text style={styles.label}>끝</Text>
              <TextInput style={[styles.input, styles.time]} keyboardType="number-pad" value={s.endSec} onChangeText={endSec => setStep(n, { endSec })} />
              <Text style={styles.label}>초</Text>
              <Text
                style={styles.link}
                accessibilityRole="button"
                accessibilityLabel={`${n + 1}단계 장면 보기`}
                onPress={() => Linking.openURL(`https://youtu.be/${videoId}?t=${whole(s.startSec) || 0}`)}
              >
                장면 보기
              </Text>
            </View>
          </Card>
        ))}
      </ScrollView>

      <View style={styles.foot}>
        {dirty ? (
          <Button title="수정 저장" onPress={save} style={styles.flex} />
        ) : (
          <Button title={d.verified ? '확인 표시 내리기' : '확인됨으로 표시'} onPress={verify} style={styles.flex} />
        )}
        <IconButton icon="more" label="더보기" onPress={more} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  failed: { paddingHorizontal: S.page },
  loading: { padding: S.page, fontSize: FS.body, fontFamily: F.r, color: C.sub },
  content: { paddingTop: 4, paddingBottom: 24 },
  head: { flexDirection: 'row', gap: 12, marginHorizontal: S.page, marginBottom: 12 },
  photo: { width: 112, height: 76, borderRadius: R.sm, backgroundColor: C.band },
  info: { flex: 1, gap: 2 },
  title: { fontSize: FS.lead, lineHeight: 22, fontFamily: F.b, color: C.ink },
  sub: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  report: { paddingVertical: 3, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  input: { marginBottom: 6, padding: 12, backgroundColor: C.soft, borderRadius: R.md, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  pair: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  ingName: { width: 110 },
  flex: { flex: 1 },
  suspect: { padding: 10, borderWidth: 1, borderColor: C.danger, borderRadius: R.lg },
  times: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  time: { width: 64, marginBottom: 0, textAlign: 'center' },
  link: { marginLeft: 'auto', paddingVertical: 8, fontSize: FS.caption, fontFamily: F.b, color: C.acc },
  foot: { flexDirection: 'row', gap: 8, padding: S.page, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
});

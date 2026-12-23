import * as Clipboard from 'expo-clipboard';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { adminImport, adminPrompt, type ImportResult } from '../../api/admin';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { parseVideoId } from '../../shared/youtube';
import { C, F, FS, R, S } from '../../theme';
import MultilineInput from '../../components/MultilineInput';

const LABEL: Record<ImportResult['result'], string> = {
  ok: '넣었어요',
  exists: '이미 서버에 있어요(삭제하고 다시 넣어야 해요)',
  invalid: '모양이 맞지 않아요',
  not_cooking: '요리 영상이 아니래요',
  not_public: '볼 수 없는 영상이에요',
  error: '유튜브에서 정보를 받지 못했어요. 다시 눌러 주세요',
};

const idsOf = (links: string) => [...new Set(links.split(/\s+/).map(parseVideoId).filter((x): x is string => !!x))];

// 운영자가 Gemini 웹(데스크탑 유료 플랜)에서 영상을 분석한 결과를 붙여 넣어 서버에 넣는다. 여러 개를 한 번에 넣을 수 있다.
export default function AdminImport() {
  const router = useRouter();
  const [links, setLinks] = useState('');
  const [text, setText] = useState('');
  const setNote = showSnack;
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const ids = idsOf(links);

  const copyPrompt = async () => {
    if (!ids.length) return setNote('유튜브 링크를 한 줄에 하나씩 적어 주세요.');
    const prompt = await adminPrompt();
    if (!prompt) return setNote('글을 받지 못했어요. 운영자 계정인지, 인터넷이 되는지 확인해 주세요.');
    const urls = ids.map(id => `https://www.youtube.com/watch?v=${id}`).join('\n');
    const many = ids.length > 1 ? '아래 영상을 각각 따로 분석하고, 영상마다 JSON 하나씩 낸다.' : '아래 영상을 분석한다.';
    await Clipboard.setStringAsync(`${many}\n${urls}\n\n${prompt}\n\n각 JSON 맨 앞에 "videoId": "영상 주소의 v= 뒤 11글자" 를 넣는다.`);
    setNote(`복사했어요. Gemini에 붙여 넣으세요 (영상 ${ids.length}개)`);
  };

  const send = async () => {
    setBusy(true);
    setResults(null);
    const r = await adminImport(text, ids.length === 1 ? ids[0] : '');
    setBusy(false);
    if (!r) return setNote('서버에 보내지 못했어요. 인터넷과 운영자 계정을 확인해 주세요.');
    setResults(r);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: '레시피 넣기', headerTitleAlign: 'center' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card plain title="1. Gemini에 보낼 글 만들기">
          <MultilineInput style={styles.input} placeholder={'유튜브 링크를 한 줄에 하나씩'} value={links} onChangeText={setLinks} autoCapitalize="none" autoCorrect={false} />
          <Text style={styles.sub}>{`영상 ${ids.length}개`}</Text>
          <Button title="글 복사하기" onPress={copyPrompt} style={styles.btn} />
          <Text style={styles.sub}>{'Gemini에 붙여 넣으면 JSON을 줘요.\n한 번에 3~5개가 안전해요.'}</Text>
        </Card>
        <Card plain title="2. Gemini 답 넣기">
          <MultilineInput style={[styles.input, styles.tall]} placeholder={'Gemini가 준 답을 통째로 붙여 넣기'} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} />
          <View style={styles.row}>
            <Button title="붙여넣기" kind="sub" onPress={async () => setText(await Clipboard.getStringAsync())} style={styles.half} />
            <Button title={busy ? '넣는 중…' : '서버에 넣기'} disabled={busy || !text.trim()} onPress={send} style={styles.half} />
          </View>
        </Card>
        {results && (
          <Card plain title={`결과 ${results.filter(r => r.result === 'ok').length}/${results.length}`}>
            {results.map((r, n) => (
              <View key={n} style={styles.resultRow}>
                <Icon name={r.result === 'ok' ? 'check-circle' : 'x'} size={18} weight={r.result === 'ok' ? 'fill' : 'bold'} color={r.result === 'ok' ? C.verified : C.danger} />
                <Text style={[styles.result, r.result !== 'ok' && styles.bad]}>
                  {`${r.videoId || '(영상 번호 없음)'} · ${LABEL[r.result]}${r.reason ? ` (${r.reason})` : ''}`}
                </Text>
              </View>
            ))}
            {results.some(r => r.result === 'ok') && <Button title="목록 보기" kind="sub" onPress={() => router.back()} style={styles.btn} />}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingVertical: 12, gap: 12, paddingBottom: 40 },
  input: { minHeight: 72, padding: 12, borderRadius: R.md, backgroundColor: C.soft, fontSize: FS.body, fontFamily: F.r, color: C.ink, textAlignVertical: 'top' },
  tall: { minHeight: 160 },
  sub: { fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.sub, marginTop: 6 },
  btn: { marginTop: 10 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  half: { flex: 1 },
  resultRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 4 },
  result: { flex: 1, fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.ink },
  bad: { color: C.danger },
});

import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTabSpace } from '../../components/TabBar';
import TopBar from '../../components/TopBar';
import Button from '../../components/Button';
import Card from '../../components/Card';
import YoutubeMark from '../../components/YoutubeMark';
import { routeForShare } from '../../flow/share';
import { C, F, FS } from '../../theme';

const YOUTUBE = 'https://www.youtube.com';
const STEPS = ['유튜브 앱에서 요리 영상 열기', '공유 누르기', "'뚝딱' 고르기"];

function YoutubeButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <Button title={title} icon={<YoutubeMark height={20} />} style={styles.button} onPress={onPress} />;
}

export default function Add() {
  const router = useRouter();
  const space = useTabSpace();
  const [wrong, setWrong] = useState(false);

  const paste = async () => {
    const route = routeForShare(await Clipboard.getStringAsync());
    if (route.startsWith('/analyze/')) router.replace(route);
    else setWrong(true);
  };

  return (
    <View style={styles.screen}>
    <TopBar title="레시피 추가" />
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: space }]}>
      <Card title="유튜브에서 바로 보내기">
        <YoutubeButton title="유튜브에서 요리 영상 찾기" onPress={() => Linking.openURL(YOUTUBE)} />
        {STEPS.map((text, n) => (
          <View key={text} style={styles.step}>
            <View style={styles.num}>
              <Text style={styles.numText}>{n + 1}</Text>
            </View>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
        <Text style={styles.note}>고르면 알아서 레시피로 정리해 줘요.</Text>
      </Card>
      <Card title="링크로 넣기">
        <Text style={styles.note}>영상 링크를 복사한 뒤 아래 버튼을 눌러요.</Text>
        {wrong && <Text style={styles.error}>복사한 글에 유튜브 링크가 없어요.</Text>}
        <YoutubeButton title="복사한 링크 붙여넣기" onPress={paste} />
      </Card>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 4, paddingBottom: 32 },
  button: { marginVertical: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.acc },
  numText: { fontSize: FS.small, lineHeight: 16, fontFamily: F.b, color: C.onAcc },
  stepText: { flex: 1, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  note: { marginTop: 6, fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.sub },
  error: { marginTop: 8, fontSize: FS.body, fontFamily: F.r, color: C.danger },
});

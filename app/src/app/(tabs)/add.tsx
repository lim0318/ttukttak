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

function YoutubeButton({ title, onPress, kind }: { title: string; onPress: () => void; kind?: 'line' }) {
  return <Button title={title} icon={<YoutubeMark height={20} />} kind={kind === 'line' ? 'sub' : undefined} style={kind === 'line' ? [styles.button, styles.lineBtn] : styles.button} onPress={onPress} />;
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
      <Card title="유튜브에서 바로 보내기" style={styles.main}>
        <YoutubeButton title="유튜브에서 요리 영상 찾기" onPress={() => Linking.openURL(YOUTUBE)} />
        <Text style={styles.note}>{"유튜브 앱 → 공유 → '뚝딱' 고르기"}</Text>
        <Text style={styles.note}>고르면 알아서 레시피로 정리해 줘요.</Text>
      </Card>
      <Text style={styles.or}>또는</Text>
      <Card title="링크로 넣기" style={styles.sub}>
        <Text style={styles.note}>영상 링크를 복사한 뒤 아래 버튼을 눌러요.</Text>
        {wrong && <Text style={styles.error}>복사한 글에 유튜브 링크가 없어요.</Text>}
        <YoutubeButton title="복사한 링크 붙여넣기" kind="line" onPress={paste} />
      </Card>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 4, paddingBottom: 32 },
  button: { marginVertical: 10 },
  main: { borderWidth: 2, borderColor: C.ink },
  sub: { backgroundColor: C.soft, elevation: 0, shadowOpacity: 0 },
  lineBtn: { backgroundColor: C.bg, borderWidth: 2, borderColor: C.ink },
  or: { textAlign: 'center', marginBottom: 10, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  note: { marginTop: 6, fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.sub },
  error: { marginTop: 8, fontSize: FS.body, fontFamily: F.r, color: C.danger },
});

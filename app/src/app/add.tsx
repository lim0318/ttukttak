import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Button from '../components/Button';
import { routeForShare } from '../flow/share';
import { C, F } from '../theme';

export default function Add() {
  const router = useRouter();
  const [wrong, setWrong] = useState(false);

  const paste = async () => {
    const route = routeForShare(await Clipboard.getStringAsync());
    if (route.startsWith('/analyze/')) router.replace(route);
    else setWrong(true);
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>유튜브에서 바로 보내기</Text>
      <Text style={styles.body}>유튜브 앱에서 요리 영상의 '공유'를 누르고 '뚝딱'을 고르세요.</Text>
      <Text style={styles.heading}>링크 붙여넣기</Text>
      <Text style={styles.body}>영상 링크를 복사한 다음 아래 버튼을 누르세요.</Text>
      {wrong && <Text style={styles.error}>복사한 글에 유튜브 링크가 없어요.</Text>}
      <Button title="링크 붙여넣기" onPress={paste} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, gap: 8, backgroundColor: C.bg },
  heading: { marginTop: 16, fontSize: 18, fontFamily: F.b, color: C.ink },
  body: { fontSize: 16, lineHeight: 25, fontFamily: F.r, color: C.sub },
  error: { fontSize: 15, fontFamily: F.r, color: C.danger },
  button: { marginTop: 16, minHeight: 56 },
});

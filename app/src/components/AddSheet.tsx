import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { routeForShare } from '../flow/share';
import { C, F, FS } from '../theme';
import Icon from './Icon';
import Sheet, { SheetRow } from './Sheet';
import YoutubeMark from './YoutubeMark';

const YOUTUBE = 'https://www.youtube.com';

// 홈의 + 버튼과 빈 홈의 버튼이 여는 "레시피 추가" 창. 유튜브로 가거나 복사한 링크를 붙여 넣는다.
export default function AddSheet({ visible, bottomInset, onClose }: { visible: boolean; bottomInset: number; onClose: () => void }) {
  const router = useRouter();
  const [wrong, setWrong] = useState(false);

  const close = () => {
    setWrong(false);
    onClose();
  };
  const paste = async () => {
    const route = routeForShare(await Clipboard.getStringAsync());
    if (route.startsWith('/analyze/')) {
      close();
      router.push(route);
    } else setWrong(true);
  };

  return (
    <Sheet visible={visible} onClose={close} bottomInset={bottomInset} title="레시피 추가" subtitle="유튜브 영상으로 레시피를 만들어요">
      <SheetRow
        icon={<YoutubeMark height={18} />}
        label="유튜브에서 요리 영상 찾기"
        note="영상에서 공유를 누르고 '뚝딱'을 고르면 돼요"
        onPress={() => {
          close();
          Linking.openURL(YOUTUBE);
        }}
      />
      <SheetRow icon={<Icon name="link" size={22} color={C.icon} />} label="복사한 링크 붙여넣기" note="영상 링크를 복사한 뒤 눌러요" onPress={paste} />
      {wrong && <Text style={styles.error}>복사한 글에 유튜브 링크가 없어요.</Text>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  error: { marginTop: 6, fontSize: FS.body, fontFamily: F.r, color: C.danger },
});

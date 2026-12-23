import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { C, F, FS } from '../theme';

// 채널의 동그란 그림. 그림이 없거나 못 불러오면 채널 이름의 첫 글자를 보여 준다.
export default function ChannelAvatar({ channel, image, size = 40 }: { channel: string; image?: string; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.circle, round]}>
      {image && failed !== image ? (
        <Image testID="channel-image" source={{ uri: image }} style={round} onError={() => setFailed(image)} />
      ) : (
        <Text style={styles.letter} maxFontSizeMultiplier={1} importantForAccessibility="no">{Array.from(channel.trim())[0] ?? ''}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: C.soft },
  letter: { fontSize: FS.body, fontFamily: F.b, color: C.sub },
});

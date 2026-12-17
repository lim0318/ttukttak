import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { playerHtml } from './playerHtml';

type Props = { videoId: string; startSec: number; endSec: number; loop?: boolean; onError: (code: number) => void };

export default function Player({ videoId, startSec, endSec, loop = true, onError }: Props) {
  const web = useRef<WebView<object>>(null);
  const { width } = useWindowDimensions();
  // baseUrl 이 Referer 가 된다. 없으면 유튜브 오류 153 이 난다.
  const source = useMemo(() => ({ html: playerHtml(videoId), baseUrl: 'https://com.ttukttak.app' }), [videoId]);
  const apply = useCallback(() => {
    web.current?.injectJavaScript(`window.setLoop(${loop});window.setSegment(${startSec},${endSec});true;`);
  }, [startSec, endSec, loop]);
  useEffect(apply, [apply]);

  return (
    <View style={[styles.box, { height: Math.max(200, (width * 9) / 16) }]}>
      <WebView<object>
        ref={web}
        source={source}
        originWhitelist={['*']}
        onLoadEnd={apply}
        onMessage={e => {
          const message = JSON.parse(e.nativeEvent.data);
          if (message.type === 'error') onError(message.code);
        }}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
      />
    </View>
  );
}

const styles = StyleSheet.create({ box: { width: '100%', backgroundColor: '#000' } });

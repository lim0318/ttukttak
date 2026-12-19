import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { signInWithGoogle } from '../api/auth';
import { Press } from './motion';
import { C, F, FS, R, S } from '../theme';

// 구글 공식 "G" 마크
function GoogleMark({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <Path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </Svg>
  );
}

// 앱을 처음 열면 나오는 로그인 화면. 로그인해야만 앱 안으로 들어간다.
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const result = await signInWithGoogle();
    setBusy(false);
    setFailed(result === 'failed');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 40 }]}>
      <View style={styles.top}>
        <Image accessibilityIgnoresInvertColors source={require('../../assets/logo-on-dark.png')} style={styles.mark} />
        <Text style={styles.logo}>뚝딱</Text>
        <Text style={styles.tag}>{'보고, 담고, 만들고.\n요리가 뚝딱.'}</Text>
      </View>
      <View style={styles.bottom}>
        {failed && <Text style={styles.error}>로그인하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.</Text>}
        <Press
          accessibilityRole="button"
          accessibilityLabel="Google로 시작하기"
          disabled={busy}
          onPress={start}
          style={[styles.button, busy && styles.busy]}
        >
          <GoogleMark />
          <Text style={styles.label}>{busy ? '로그인 중…' : 'Google로 시작하기'}</Text>
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.acc, paddingHorizontal: S.page + 8 },
  top: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  mark: { width: 170, height: 170, marginBottom: -8 },
  logo: { fontSize: 56, lineHeight: 68, fontFamily: F.b, color: C.onAcc, letterSpacing: -2 },
  tag: { marginTop: 10, textAlign: 'center', fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: 'rgba(255,255,255,0.65)' },
  bottom: { gap: 12 },
  error: { fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.dangerOnDark, textAlign: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, borderRadius: R.pill, backgroundColor: C.bg },
  busy: { opacity: 0.6 },
  label: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
});

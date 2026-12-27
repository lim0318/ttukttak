import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { signInWithGoogle } from '../api/auth';
import { showSnack } from './dialogs';
import { afterIntro } from './Intro';
import KakaoMark from './KakaoMark';
import { Press, reduced } from './motion';
import { C, F, FS, R, S } from '../theme';

// 카카오가 정한 버튼 색
const KAKAO = '#fee500';
const KAKAO_INK = '#191600';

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

function AppleMark() {
  return (
    <Svg width={16} height={18} viewBox="0 0 384 512">
      <Path fill="#ffffff" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </Svg>
  );
}

/** 냄비가 두 번 통통하고 "뚝딱"이 콕 찍히는 한 바퀴(ms) */
const BEAT = 3000;

// 시안(docs/mockups/login-ideas5 의 '살짝 가깝게')은 너비 320 에서 잰 것이라 화면 너비에 맞춰 키운다.
function Brand() {
  const { width } = useWindowDimensions();
  const k = Math.min(width / 320, 1.3);
  // 0~1 이 한 바퀴다. 동작 줄이기를 켜면 다 나온 상태(1)로 둔다.
  const t = useRef(new Animated.Value(reduced() ? 1 : 0)).current;
  useEffect(() => {
    if (reduced()) return;
    const beat = Animated.loop(Animated.timing(t, { toValue: 1, duration: BEAT, easing: Easing.linear, useNativeDriver: true }));
    // 켜는 화면이 걷힐 때 시작해야 첫 통통이 보인다.
    const cancel = afterIntro(() => beat.start());
    return () => {
      cancel();
      beat.stop();
    };
  }, [t]);
  const hop = [0, 0.08, 0.12, 0.17, 0.2, 0.24, 0.3, 1];
  const pot = {
    width: 130 * k,
    height: 130 * k,
    transformOrigin: 'bottom',
    transform: [
      { scaleX: t.interpolate({ inputRange: hop, outputRange: [1, 1, 1.1, 1, 1, 1.1, 1, 1] }) },
      { scaleY: t.interpolate({ inputRange: hop, outputRange: [1, 1, 0.9, 1, 1, 0.9, 1, 1] }) },
    ],
  };
  const stamp = {
    width: 75 * k,
    height: 42 * k,
    marginLeft: 8 * k,
    opacity: t.interpolate({ inputRange: [0, 0.06, 0.14, 1], outputRange: [0, 0, 1, 1] }),
    transform: [{ scale: t.interpolate({ inputRange: [0, 0.06, 0.14, 1], outputRange: [1.5, 1.5, 1, 1] }) }],
  };
  const line = [styles.line, { fontSize: 40 * k, lineHeight: 52 * k }];
  return (
    <View style={styles.top}>
      <Animated.Image accessibilityIgnoresInvertColors source={require('../../assets/logo-on-light.png')} style={[styles.pot, pot]} />
      <View accessible accessibilityRole="header" accessibilityLabel="영상 보고, 요리가 뚝딱." style={[styles.words, { marginTop: 8 * k }]}>
        <Text style={line}>영상 보고,</Text>
        <View style={styles.row}>
          <Text style={line}>요리가</Text>
          <Animated.Image accessibilityIgnoresInvertColors source={require('../../assets/wordmark.png')} style={[styles.word, stamp]} />
        </View>
      </View>
    </View>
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
      <Brand />
      <View style={styles.bottom}>
        {failed && <Text style={styles.error}>로그인하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.</Text>}
        {/* 세 버튼은 크기를 같게 둔다(구글·애플의 버튼 규칙). 카카오와 애플은 아직 연동 전이다. */}
        <Press accessibilityRole="button" accessibilityLabel="카카오로 시작하기" onPress={() => showSnack('카카오 로그인은 준비 중이에요')} style={[styles.button, styles.kakao]}>
          <KakaoMark />
          <Text style={[styles.label, styles.kakaoLabel]}>카카오로 시작하기</Text>
        </Press>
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
        <Press accessibilityRole="button" accessibilityLabel="Apple로 시작하기" onPress={() => showSnack('Apple 로그인은 준비 중이에요')} style={[styles.button, styles.apple]}>
          <AppleMark />
          <Text style={[styles.label, styles.appleLabel]}>Apple로 시작하기</Text>
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: S.page + 8 },
  top: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pot: { resizeMode: 'contain' },
  words: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { fontFamily: F.b, color: C.ink },
  word: { resizeMode: 'contain' },
  bottom: { gap: 10, marginHorizontal: 22 },
  error: { fontSize: FS.caption, lineHeight: 20, fontFamily: F.r, color: C.danger, textAlign: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 48, borderRadius: R.pill, borderWidth: 1, borderColor: C.grip, backgroundColor: C.bg },
  kakao: { borderColor: KAKAO, backgroundColor: KAKAO },
  kakaoLabel: { color: KAKAO_INK },
  apple: { borderColor: '#000000', backgroundColor: '#000000' },
  appleLabel: { color: '#ffffff' },
  busy: { opacity: 0.6 },
  label: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
});

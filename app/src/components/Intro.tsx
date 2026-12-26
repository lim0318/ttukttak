import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text } from 'react-native';
import { C, F, FS } from '../theme';
import { reduced } from './motion';

/** 로고를 보여 주는 시간과 서서히 사라지는 시간(ms) */
const HOLD = 500;
const FADE = 300;

// 앱을 켠 직후 로고와 이름을 잠깐 덮어 두었다가 첫 화면으로 서서히 넘어간다. 누르는 것은 막지 않는다.
export default function Intro() {
  const opacity = useRef(new Animated.Value(1)).current;
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: reduced() ? 0 : FADE, useNativeDriver: true }).start();
    }, HOLD);
    // 움직임이 끝났는지와 상관없이 시간이 지나면 치운다.
    const gone = setTimeout(() => setDone(true), HOLD + FADE);
    return () => {
      clearTimeout(id);
      clearTimeout(gone);
    };
  }, [opacity]);
  if (done) return null;
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.cover, { opacity }]}>
      <Image accessibilityIgnoresInvertColors source={require('../../assets/logo-on-light.png')} style={styles.logo} />
      <Text style={styles.name}>뚝딱</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: C.bg },
  logo: { width: 96, height: 96, resizeMode: 'contain' },
  name: { fontSize: FS.display, letterSpacing: -0.5, fontFamily: F.b, color: C.ink },
});

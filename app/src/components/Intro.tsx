import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { soft } from '../flow/haptic';
import { C } from '../theme';
import { reduced } from './motion';

/** "뚝", "딱"이 찍히는 때, 사라지기 시작하는 때, 사라지는 데 걸리는 시간(ms) */
const TTUK = 150;
const TTAK = 420;
const HOLD = 950;
const FADE = 300;

// 켜는 화면이 덮고 있는 동안에는 뒤 화면의 움직임이 보이지 않는다. 뒤 화면은 움직임을 여기에 맡겨 걷힐 때 시작한다.
let covering = false;
const waiting = new Set<() => void>();
const uncover = () => {
  covering = false;
  waiting.forEach(run => run());
  waiting.clear();
};

/** 켜는 화면이 있으면 걷히기 시작할 때, 없으면 바로 run 을 부른다. 돌려주는 함수는 맡긴 것을 거둔다. */
export function afterIntro(run: () => void): () => void {
  if (!covering) {
    run();
    return () => {};
  }
  waiting.add(run);
  return () => void waiting.delete(run);
}

// 앱을 켠 직후 덮어 두는 화면. "뚝", "딱"이 한 자씩 찍히고 그때마다 냄비가 눌렸다 펴지며 진동한다. 누르는 것은 막지 않는다.
export default function Intro() {
  const opacity = useRef(new Animated.Value(1)).current;
  const still = reduced();
  const ttuk = useRef(new Animated.Value(still ? 1 : 0)).current;
  const ttak = useRef(new Animated.Value(still ? 1 : 0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);
  // 뒤 화면의 effect 가 먼저 돌기 때문에 effect 가 아니라 처음 그릴 때 표시한다.
  useState(() => (covering = true));
  useEffect(() => {
    const hit = (letter: Animated.Value) => () => {
      if (reduced()) return;
      soft();
      Animated.spring(letter, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: true }).start();
      Animated.sequence([
        Animated.timing(squash, { toValue: 1, duration: 80, useNativeDriver: true }),
        Animated.timing(squash, { toValue: 0, duration: 110, useNativeDriver: true }),
      ]).start();
    };
    const ids = [
      setTimeout(hit(ttuk), TTUK),
      setTimeout(hit(ttak), TTAK),
      setTimeout(() => {
        uncover();
        Animated.timing(opacity, { toValue: 0, duration: reduced() ? 0 : FADE, useNativeDriver: true }).start();
      }, HOLD),
      // 움직임이 끝났는지와 상관없이 시간이 지나면 치운다.
      setTimeout(() => setDone(true), HOLD + FADE),
    ];
    return () => {
      ids.forEach(clearTimeout);
      covering = false;
    };
  }, [opacity, ttuk, ttak, squash]);
  if (done) return null;
  const stamp = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }],
  });
  const pot = {
    transformOrigin: 'bottom',
    transform: [
      { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
      { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) },
    ],
  };
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.cover, { opacity }]}>
      <Animated.Image accessibilityIgnoresInvertColors source={require('../../assets/logo-on-light.png')} style={[styles.logo, pot]} />
      <View accessible accessibilityLabel="뚝딱" style={styles.name}>
        <Animated.Image accessibilityIgnoresInvertColors source={require('../../assets/wordmark-ttuk.png')} style={[styles.letter, stamp(ttuk)]} />
        <Animated.Image accessibilityIgnoresInvertColors source={require('../../assets/wordmark-ttak.png')} style={[styles.letter, stamp(ttak)]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  logo: { width: 96, height: 96, resizeMode: 'contain' },
  name: { width: 58, height: 33 },
  letter: { position: 'absolute', top: 0, left: 0, width: 58, height: 33, resizeMode: 'contain' },
});

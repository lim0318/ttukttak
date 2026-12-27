import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, type ImageProps, Pressable, type PressableProps, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { C, M, thumbFallback } from '../theme';

// 기기에서 "동작 줄이기"를 켜면 앱의 모든 움직임을 끈다. 시작할 때 한 번 읽고, 바뀌면 따라간다.
let reduce = false;
try {
  AccessibilityInfo.isReduceMotionEnabled?.()?.then(v => { reduce = v; }).catch(() => {});
  AccessibilityInfo.addEventListener?.('reduceMotionChanged', v => { reduce = v; });
} catch {
  // 읽지 못하면 움직임을 그대로 둔다.
}
export const reduced = (): boolean => reduce;
/** 움직임을 줄이는 중이면 0 */
export const ms = (n: number): number => (reduce ? 0 : n);

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number };

/** 누르는 동안 살짝 줄어들었다가 돌아오는 Pressable. 앱의 눌리는 것은 이걸 쓴다. */
export function Press({ scaleTo = M.press, style, onPressIn, onPressOut, ...rest }: PressProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const go = (toValue: number) => {
    if (reduce) return;
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
    Animated.timing(fade, { toValue: toValue === 1 ? 1 : M.pressFade, duration: 120, useNativeDriver: true }).start();
  };
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={e => {
        go(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={e => {
        go(1);
        onPressOut?.(e);
      }}
      // 꺼진 버튼이나 일부러 흐리게 둔 것은 눌림 효과의 투명도가 덮지 않게 한다.
      style={[style, { transform: [{ scale }] }, !rest.disabled && StyleSheet.flatten(style)?.opacity === undefined && { opacity: fade }]}
    />
  );
}

/** on 이 켜지는 순간 한 번 커졌다 돌아온다(하트, 체크). */
export function Pop({ on, children }: { on: boolean; children: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on && !reduce) {
      Animated.sequence([
        Animated.timing(scale, { toValue: M.pop, duration: 110, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 10 }),
      ]).start();
    }
  }, [on, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

/** 사진이 다 불러와지면 서서히 나타나는 Image. 그 전에는 바탕색만 보인다. */
export function FadeImage({ onLoad, onError, style, source, ...rest }: ImageProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  // 연하게 쓰는 그림(style 의 opacity)은 그 진하기까지만 나타난다.
  const dim = StyleSheet.flatten(style)?.opacity as number | undefined;
  const [failed, setFailed] = useState(false);
  const uri = (source as { uri?: string } | undefined)?.uri;
  // 고화질 썸네일이 없는 영상은 작은 썸네일로 바꿔 받는다.
  const shown = failed && uri ? { uri: thumbFallback(uri) } : source;
  return (
    <Animated.Image
      {...rest}
      source={shown}
      onError={e => {
        if (!failed && uri && uri !== thumbFallback(uri)) setFailed(true);
        onError?.(e);
      }}
      style={[style, { opacity: dim === undefined ? opacity : opacity.interpolate({ inputRange: [0, 1], outputRange: [0, dim] }) }]}
      onLoad={e => {
        Animated.timing(opacity, { toValue: 1, duration: ms(M.fade), useNativeDriver: true }).start();
        onLoad?.(e);
      }}
    />
  );
}

/** 처음 나타날 때 아래에서 살짝 올라오며 나타난다. delay 로 차례를 준다. */
export function Enter({ delay = 0, still, style, children }: { delay?: number; still?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  // 처음 그릴 때 정한 값을 계속 쓴다. 나중에 순서가 바뀌어도 새로 그리지 않는다.
  const off = useRef(reduce || !!still).current;
  const t = useRef(new Animated.Value(off ? 1 : 0)).current;
  useEffect(() => {
    if (off) {
      t.setValue(1);
      return;
    }
    Animated.timing(t, { toValue: 1, duration: M.enter, delay, useNativeDriver: true }).start();
  }, [t, delay, off]);
  return (
    <Animated.View style={[style, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** 비율(0~1)이 바뀌면 부드럽게 늘어나는 막대. */
export function ProgressBar({ ratio, color, track, height = 5, style }: { ratio: number; color: string; track: string; height?: number; style?: StyleProp<ViewStyle> }) {
  const width = useRef(new Animated.Value(ratio)).current;
  useEffect(() => {
    Animated.timing(width, { toValue: ratio, duration: ms(M.bar), useNativeDriver: false }).start();
  }, [ratio, width]);
  return (
    <View style={[{ height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: track }, style]}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** value 가 바뀌면 한 번 살짝 커졌다 돌아온다(숫자). 처음 그릴 때는 움직이지 않는다. */
export function Bump({ value, children, style }: { value: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: M.bump, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 10 }),
    ]).start();
  }, [value, scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

const DOTS: [number, number][] = [[-11, -13], [0, -19], [11, -13]];

/** 켜지는 순간 톡 튀면서 작은 점 세 개가 위로 퍼진다(하트). */
export function Burst({ on, color, children }: { on: boolean; color: string; children: ReactNode }) {
  const t = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on && !reduce) {
      t.setValue(0);
      Animated.timing(t, { toValue: 1, duration: 420, useNativeDriver: true }).start();
    }
  }, [on, t]);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Pop on={on}>{children}</Pop>
      {DOTS.map(([dx, dy]) => (
        <Animated.View
          key={dx}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: color,
            opacity: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
            transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) }, { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) }],
          }}
        />
      ))}
    </View>
  );
}

/** 불러오는 동안 은은하게 깜빡이는 회색 칸(스켈레톤). */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return <Animated.View testID="skeleton" style={[style, { backgroundColor: C.band, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }]} />;
}

export { Image };

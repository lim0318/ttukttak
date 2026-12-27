import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Keyboard, KeyboardAvoidingView, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { rubberband, shouldClose } from '../flow/drag';
import { C, F, FS, R, spring, thumbFallback } from '../theme';
import Icon from './Icon';
import { soft } from '../flow/haptic';
import { reduced, Press } from './motion';

/** 위로 끌 때 아래가 비어 보이지 않게 창 아래를 늘려 둔 높이. 고무줄도 이 이상은 따라오지 않는다. */
const BLEED = 40;
/** 아직 높이를 재기 전에 쓰는 값 */
const FALLBACK_HEIGHT = 320;
/** 놓았을 때 이 시간(ms)보다 오래 멈춰 있었으면 속도는 0 으로 본다. */
const IDLE_MS = 100;

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  /** 휴대폰 아래 막대 높이. 맨 아래가 가려지지 않게 그만큼 띄운다. */
  bottomInset: number;
  closeLabel?: string;
  title: string;
  subtitle?: string;
  /** 제목 왼쪽의 작은 사진(레시피 메뉴) */
  photo?: string;
  /** 머리 오른쪽의 글자 버튼(필터 초기화) */
  action?: { label: string; accessibilityLabel?: string; onPress: () => void };
  /** 안에 스크롤되는 목록이 있으면 true. 목록을 밀 때 창이 같이 끌리지 않도록 머리 부분만 잡아서 끌 수 있다. */
  scrolls?: boolean;
  children: ReactNode;
};

// 아래에서 올라오는 창의 바깥틀. 필터, 신고, 메뉴, 레시피 추가가 모두 이 틀과 같은 머리(제목, 설명, 오른쪽 글자 버튼)를 쓴다.
// 열고 닫는 것은 기기의 기본 움직임이고, 손가락으로 아래로 끌어 닫는 것은 여기서 한다.
export default function Sheet(props: SheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Panel {...props} />
    </Modal>
  );
}

// 끌어서 닫기: 잡은 자리부터 손가락을 그대로 따라가고, 놓는 순간의 속도를 이어받는다.
// 멈출 자리가 반을 넘으면 닫고, 아니면 되돌아온다. 위로 끌면 고무줄처럼 조금만 따라온다. 움직이는 중에도 다시 잡을 수 있다.
function Panel({ visible, onClose, bottomInset, closeLabel = '닫기', title, subtitle, photo, action, scrolls, children }: SheetProps) {
  const dy = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(0);
  const size = useRef(0);
  const pos = useRef(0);
  const base = useRef(0);
  const busy = useRef(false);
  const lastMove = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = dy.addListener(({ value }) => {
      pos.current = value;
    });
    return () => {
      dy.removeListener(id);
      clearTimeout(timer.current);
    };
  }, [dy]);

  // 다시 열릴 때는 제자리에서 시작한다.
  useEffect(() => {
    clearTimeout(timer.current);
    if (visible) dy.setValue(0);
  }, [visible, dy]);

  const pan = useMemo(() => {
    const back = (velocity: number) => {
      if (reduced()) {
        dy.setValue(0);
        return;
      }
      busy.current = true;
      // 눈에 띄지 않을 만큼 가까워지면 끝난 것으로 본다. 끝까지 기다리면 그동안 누르는 것이 먹히지 않는다.
      Animated.spring(dy, { toValue: 0, velocity, ...spring(0.3, 0.85), restDisplacementThreshold: 0.5, restSpeedThreshold: 20, useNativeDriver: false }).start(() => {
        busy.current = false;
      });
    };
    const release = (velocity: number) => {
      const h = size.current || FALLBACK_HEIGHT;
      if (!shouldClose(pos.current, velocity, h)) {
        back(velocity);
        return;
      }
      soft();
      Keyboard.dismiss();
      const done = () => {
        busy.current = false;
        close.current();
        // 부모가 닫기를 받아 주지 않아 아직 떠 있으면 제자리로 돌려 놓는다. 안 보이는 채로 화면을 막으면 안 된다.
        timer.current = setTimeout(() => back(0), 400);
      };
      if (reduced()) {
        dy.setValue(h);
        done();
        return;
      }
      busy.current = true;
      // 화면 가장자리를 조금 지나는 곳을 향해 가서, 가장자리를 넘은 것이 눈에 안 띄는 가까이에 오면 바로 닫기를 알린다.
      Animated.spring(dy, { toValue: h + 24, velocity, ...spring(0.35), overshootClamping: true, restDisplacementThreshold: 8, restSpeedThreshold: 200, useNativeDriver: false }).start(({ finished }) => {
        if (finished) done();
      });
    };
    const speed = (vy: number) => (Date.now() - lastMove.current > IDLE_MS ? 0 : vy * 1000);
    return PanResponder.create({
      // 누를 것이 없는 곳(머리의 제목, 사진, 빈 곳)에서 시작한 끌기는 처음부터 시트가 잡는다. 이렇게 하지 않으면 그런 곳에서는 손가락 움직임이 전혀 오지 않는다.
      // 누를 것이 있는 줄은 그 줄이 먼저 받으므로 눌러서 고르는 것은 그대로고, 세로로 밀 때만 시트가 가져간다.
      onStartShouldSetPanResponder: () => true,
      // 움직이는 중에 닿으면 바로 잡는다.
      onStartShouldSetPanResponderCapture: () => busy.current && Math.abs(pos.current) > 1,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        clearTimeout(timer.current);
        dy.stopAnimation();
        busy.current = false;
        base.current = pos.current;
        lastMove.current = Date.now();
      },
      onPanResponderMove: (_, g) => {
        lastMove.current = Date.now();
        const raw = base.current + g.dy;
        dy.setValue(raw < 0 ? -rubberband(-raw, BLEED) : raw);
      },
      onPanResponderRelease: (_, g) => release(speed(g.vy)),
      onPanResponderTerminate: () => back(0),
      onPanResponderTerminationRequest: () => false,
    });
  }, [dy]);

  const grab = pan.panHandlers;
  const dim = dy.interpolate({ inputRange: [0, Math.max(height, 1)], outputRange: [1, 0], extrapolate: 'clamp' });
  return (
    // 키보드가 올라오면 창을 그만큼 올린다. 없으면 입력칸과 버튼이 가려진다.
    <KeyboardAvoidingView testID="sheet-keyboard" style={styles.screen} behavior="padding">
      <Animated.View pointerEvents="none" style={[styles.scrim, { opacity: dim }]} />
      <Pressable accessibilityLabel={closeLabel} style={styles.backdrop} onPress={onClose} />
      <Animated.View
        testID="sheet"
        {...(scrolls ? null : grab)}
        onLayout={e => {
          size.current = e.nativeEvent.layout.height - BLEED;
          setHeight(size.current);
        }}
        style={[styles.sheet, { paddingBottom: bottomInset + 24 + BLEED, transform: [{ translateY: dy }] }]}
      >
        <View testID="sheet-head" {...(scrolls ? grab : null)}>
          <View style={styles.grip} />
          <View style={styles.head}>
            {photo ? <Image accessibilityIgnoresInvertColors source={{ uri: thumbFallback(photo) }} style={styles.photo} /> : null}
            <View style={styles.flex}>
              <Text numberOfLines={1} style={styles.title}>{title}</Text>
              {subtitle ? <Text numberOfLines={1} style={styles.sub}>{subtitle}</Text> : null}
            </View>
            {action ? (
              <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={action.accessibilityLabel ?? action.label} hitSlop={10} onPress={action.onPress}>
                <Text style={styles.action}>{action.label}</Text>
              </Press>
            ) : null}
          </View>
        </View>
        {children}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

// 창 안에서 고르는 한 줄(왼쪽 그림, 이름, 작은 설명). 메뉴와 레시피 추가가 같은 줄을 쓴다.
export function SheetRow({ icon, label, note, danger, selected, onPress }: {
  icon?: ReactNode;
  label: string;
  note?: string;
  danger?: boolean;
  /** 여럿 중 하나를 고르는 줄. 고른 줄에는 체크를 붙인다 */
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Press scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={styles.row}
      onPress={onPress}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      {selected === undefined ? null : <View style={styles.icon}>{selected ? <Icon name="check" size={20} weight="bold" color={C.ink} /> : null}</View>}
      <View style={styles.flex}>
        <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: C.scrim },
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  sheet: { marginBottom: -BLEED, padding: 20, paddingTop: 10, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, backgroundColor: C.bg },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: C.grip },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8 },
  photo: { width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.band },
  title: { fontSize: FS.title, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  action: { fontSize: FS.body, fontFamily: F.sb, color: C.sub },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  icon: { minWidth: 30, alignItems: 'center' },
  label: { fontSize: FS.lead, fontFamily: F.sb, color: C.ink },
  danger: { color: C.danger },
  // '→' 처럼 글꼴에 없는 글자가 있어도 줄마다 높이가 같게 한다.
  note: { marginTop: 1, fontSize: FS.caption, lineHeight: Math.round(FS.caption * 1.3), fontFamily: F.r, color: C.sub },
});

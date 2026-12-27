import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from './Button';
import { keepWords } from './keepWords';
import Icon, { type IconName } from './Icon';
import DayPickerSheet from './DayPickerSheet';
import Sheet, { SheetRow } from './Sheet';
import { reduced, Press } from './motion';
import { FAB_SIZE } from '../flow/bottomSpace';
import { warn } from '../flow/haptic';
import { C, F, FS, R, S, spring } from '../theme';

// 앱의 모든 확인 창, 고르는 메뉴, 스낵바는 여기서 연다. 안드로이드 기본 알림창은 쓰지 않는다.
// 화면에서는 showConfirm / showMenu / showInfo / showSnack 만 부르고, 그릴 곳(DialogHost)은 _layout 에 하나 있다.

export type MenuItem = { label: string; icon?: IconName; danger?: boolean; onPress: () => void };

export type Dialog =
  | { kind: 'menu'; title: string; subtitle?: string; photo?: string; items: MenuItem[] }
  | { kind: 'confirm'; title: string; message?: string; confirmLabel: string; danger?: boolean; onConfirm: () => void }
  | { kind: 'info'; title: string; message?: string }
  | { kind: 'days'; title: string; subtitle?: string; marked: string[]; onConfirm: (days: string[]) => void | Promise<void> };

export type Snack = { id: number; text: string; action?: { label: string; onPress: () => void } };

let dialog: Dialog | null = null;
let snack: Snack | null = null;
let snackId = 0;
let snackTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const currentDialog = () => dialog;
export const currentSnack = () => snack;

const open = (next: Dialog) => {
  dialog = next;
  emit();
};
export const closeDialog = () => {
  dialog = null;
  emit();
};
export const showMenu = (d: Omit<Extract<Dialog, { kind: 'menu' }>, 'kind'>) => open({ kind: 'menu', ...d });
export const showConfirm = (d: Omit<Extract<Dialog, { kind: 'confirm' }>, 'kind'>) => {
  if (d.danger) warn();
  open({ kind: 'confirm', ...d });
};
export const showDays = (d: Omit<Extract<Dialog, { kind: 'days' }>, 'kind'>) => open({ kind: 'days', ...d });
export const showInfo = (d: Omit<Extract<Dialog, { kind: 'info' }>, 'kind'>) => open({ kind: 'info', ...d });

export const SNACK_MS = 2500;
/** 스낵바가 내려가며 사라지는 데 걸리는 시간. 이 뒤에 화면에서 뺀다. */
export const SNACK_EXIT_MS = 300;
const SNACK_IN = { ...spring(0.35), overshootClamping: true, useNativeDriver: true } as const;
const SNACK_OUT = { ...spring(0.25), overshootClamping: true, useNativeDriver: true } as const;
// 누를 것이 있으면 읽고 누를 시간을 더 준다.
export const SNACK_ACTION_MS = 5000;
/** hold: 기다리는 중이라는 말은 다음 말이 올 때까지 남긴다. */
export function showSnack(text: string, action?: Snack['action'], hold?: boolean) {
  clearTimeout(snackTimer);
  snack = { id: ++snackId, text, action };
  emit();
  if (!hold) snackTimer = setTimeout(hideSnack, action ? SNACK_ACTION_MS : SNACK_MS);
}
export function hideSnack() {
  clearTimeout(snackTimer);
  snack = null;
  emit();
}

const useStore = <T,>(get: () => T) => useSyncExternalStore(subscribe, get, get);

function Menu({ d }: { d: Extract<Dialog, { kind: 'menu' }> }) {
  const { bottom } = useSafeAreaInsets();
  const pick = (item: MenuItem) => {
    closeDialog();
    item.onPress();
  };
  const normal = d.items.filter(i => !i.danger);
  const danger = d.items.filter(i => i.danger);
  const row = (item: MenuItem) => (
    <SheetRow
      key={item.label}
      label={item.label}
      danger={item.danger}
      icon={item.icon ? <Icon name={item.icon} size={22} color={item.danger ? C.danger : C.icon} /> : undefined}
      onPress={() => pick(item)}
    />
  );
  return (
    <Sheet visible onClose={closeDialog} bottomInset={bottom} title={d.title} subtitle={d.subtitle} photo={d.photo}>
      {normal.map(row)}
      {danger.length > 0 && normal.length > 0 ? <View style={styles.gap} /> : null}
      {danger.map(row)}
    </Sheet>
  );
}

function Days({ d }: { d: Extract<Dialog, { kind: 'days' }> }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <DayPickerSheet
      title={d.title}
      subtitle={d.subtitle}
      marked={d.marked}
      bottomInset={bottom}
      onClose={closeDialog}
      onConfirm={days => {
        closeDialog();
        d.onConfirm(days);
      }}
    />
  );
}

function Box({ d }: { d: Extract<Dialog, { kind: 'confirm' | 'info' }> }) {
  const danger = d.kind === 'confirm' && d.danger;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeDialog}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={closeDialog} />
        <View style={styles.box}>
          <Text style={styles.boxTitle}>{keepWords(d.title)}</Text>
          {d.message ? <Text style={styles.boxText}>{keepWords(d.message)}</Text> : null}
          <View style={styles.buttons}>
            {d.kind === 'confirm' ? (
              <>
                <Button title="취소" kind="sub" onPress={closeDialog} style={styles.flex} />
                <Button
                  title={d.confirmLabel}
                  kind={danger ? 'danger' : 'main'}
                  onPress={() => {
                    closeDialog();
                    d.onConfirm();
                  }}
                  style={styles.flex}
                />
              </>
            ) : (
              <Button title="닫기" kind="sub" onPress={closeDialog} style={styles.flex} />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * 스낵바는 아래에서 살짝 올라오며 나타나고, 사라질 때는 같은 길로 내려간다(튕김 없음).
 * 연달아 띄우면 사라졌다 다시 뜨지 않고 그 자리에서 글만 바뀐다. 그래서 s 가 비어도 마지막 글을 들고 있다가 내려간 뒤에 뺀다.
 */
function SnackBar({ s, lift, inverse }: { s: Snack | null; lift: number; inverse?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const p = useRef(new Animated.Value(0)).current;
  const last = useRef<Snack | null>(s);
  const [mounted, setMounted] = useState(s !== null);
  if (s) last.current = s;
  const open = s !== null;
  const shownBefore = useRef(open);
  useEffect(() => {
    if (open) {
      shownBefore.current = true;
      setMounted(true);
      if (reduced()) p.setValue(1);
      else Animated.spring(p, { toValue: 1, ...SNACK_IN }).start();
      return;
    }
    // 한 번도 안 뜬 채로 처음 그려질 때는 내려갈 것이 없다.
    if (!shownBefore.current) return;
    if (reduced()) {
      p.setValue(0);
      setMounted(false);
      return;
    }
    Animated.spring(p, { toValue: 0, ...SNACK_OUT }).start();
    const t = setTimeout(() => setMounted(false), SNACK_EXIT_MS);
    return () => clearTimeout(t);
  }, [open, p]);
  const shown = s ?? last.current;
  if (!shown || (!s && !mounted)) return null;
  return (
    <Animated.View
      testID="snack"
      // 내려가는 중에는 눌러도 아무 일이 없다.
      pointerEvents={s ? 'box-none' : 'none'}
      style={[styles.snackWrap, { bottom: bottom + lift, opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}
    >
      <View accessibilityLiveRegion="polite" style={[styles.snack, inverse && styles.snackInverse]}>
        <Text style={[styles.snackText, inverse && styles.snackTextInverse]}>{keepWords(shown.text)}</Text>
        {shown.action ? (
          <Press scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={shown.action.label}
            hitSlop={10}
            onPress={() => {
              hideSnack();
              shown.action!.onPress();
            }}
          >
            <Text style={styles.snackAction}>{shown.action.label}</Text>
          </Press>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** lift: 스낵바를 아래 막대나 버튼 위로 띄우는 높이, inverse: 어두운 화면에서는 밝게. 화면마다 _layout 이 정한다. */
export default function DialogHost({ lift = 24, inverse }: { lift?: number; inverse?: boolean }) {
  const d = useStore(currentDialog);
  const s = useStore(currentSnack);
  return (
    <>
      {d?.kind === 'menu' ? <Menu d={d} /> : d?.kind === 'days' ? <Days d={d} /> : d ? <Box d={d} /> : null}
      <SnackBar s={s} lift={lift} inverse={inverse} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { height: 8, marginHorizontal: -16, marginVertical: 6, backgroundColor: C.band },
  backdrop: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: C.scrim },
  box: { padding: 22, gap: 6, borderRadius: R.xl, backgroundColor: C.bg },
  boxTitle: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  boxText: { fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.sub },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 14, alignSelf: 'stretch' },
  snackWrap: { position: 'absolute', left: S.page, right: S.page },
  snack: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: FAB_SIZE, paddingVertical: 14, paddingHorizontal: 16, borderRadius: R.md, backgroundColor: C.ink },
  snackText: { flex: 1, fontSize: FS.body, fontFamily: F.r, color: C.onAcc },
  snackAction: { fontSize: FS.body, fontFamily: F.b, color: C.accent },
  snackInverse: { backgroundColor: C.bg },
  snackTextInverse: { color: C.ink },
});

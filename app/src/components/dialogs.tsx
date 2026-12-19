import { useSyncExternalStore } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from './Button';
import Icon, { type IconName } from './Icon';
import Sheet from './Sheet';
import { C, F, FS, R, S } from '../theme';

// 앱의 모든 확인 창, 고르는 메뉴, 스낵바는 여기서 연다. 안드로이드 기본 알림창은 쓰지 않는다.
// 화면에서는 showConfirm / showMenu / showInfo / showSnack 만 부르고, 그릴 곳(DialogHost)은 _layout 에 하나 있다.

export type MenuItem = { label: string; icon?: IconName; danger?: boolean; onPress: () => void };

export type Dialog =
  | { kind: 'menu'; title: string; subtitle?: string; photo?: string; items: MenuItem[] }
  | { kind: 'confirm'; icon: IconName; title: string; message?: string; confirmLabel: string; danger?: boolean; onConfirm: () => void }
  | { kind: 'info'; icon: IconName; title: string; message?: string };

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
export const showConfirm = (d: Omit<Extract<Dialog, { kind: 'confirm' }>, 'kind'>) => open({ kind: 'confirm', ...d });
export const showInfo = (d: Omit<Extract<Dialog, { kind: 'info' }>, 'kind'>) => open({ kind: 'info', ...d });

export const SNACK_MS = 2500;
export function showSnack(text: string, action?: Snack['action']) {
  clearTimeout(snackTimer);
  snack = { id: ++snackId, text, action };
  emit();
  snackTimer = setTimeout(hideSnack, SNACK_MS);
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
    <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} style={styles.item} onPress={() => pick(item)}>
      {item.icon ? <Icon name={item.icon} size={22} color={item.danger ? C.danger : C.icon} /> : null}
      <Text style={[styles.itemLabel, item.danger && styles.danger]}>{item.label}</Text>
    </Pressable>
  );
  return (
    <Sheet visible onClose={closeDialog} bottomInset={bottom}>
      <View style={styles.head}>
        {d.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: d.photo }} style={styles.photo} /> : null}
        <View style={styles.flex}>
          <Text numberOfLines={1} style={styles.title}>{d.title}</Text>
          {d.subtitle ? <Text numberOfLines={1} style={styles.sub}>{d.subtitle}</Text> : null}
        </View>
      </View>
      {normal.map(row)}
      {danger.length > 0 && normal.length > 0 ? <View style={styles.gap} /> : null}
      {danger.map(row)}
    </Sheet>
  );
}

function Box({ d }: { d: Exclude<Dialog, { kind: 'menu' }> }) {
  const danger = d.kind === 'confirm' && d.danger;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeDialog}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={closeDialog} />
        <View style={styles.box}>
          <View style={[styles.circle, danger && styles.circleDanger]}>
            <Icon name={d.icon} size={24} color={danger ? C.danger : C.icon} />
          </View>
          <Text style={styles.boxTitle}>{d.title}</Text>
          {d.message ? <Text style={styles.boxText}>{d.message}</Text> : null}
          <View style={styles.buttons}>
            {d.kind === 'confirm' ? (
              <>
                <Button title="취소" kind="sub" onPress={closeDialog} style={styles.flex} />
                <Button
                  title={d.confirmLabel}
                  onPress={() => {
                    closeDialog();
                    d.onConfirm();
                  }}
                  style={[styles.flex, danger && styles.confirmDanger]}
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

function SnackBar({ s }: { s: Snack }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.snackWrap, { bottom: bottom + 24 }]}>
      <View accessibilityLiveRegion="polite" style={styles.snack}>
        <Text style={styles.snackText}>{s.text}</Text>
        {s.action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.action.label}
            hitSlop={10}
            onPress={() => {
              hideSnack();
              s.action!.onPress();
            }}
          >
            <Text style={styles.snackAction}>{s.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function DialogHost() {
  const d = useStore(currentDialog);
  const s = useStore(currentSnack);
  return (
    <>
      {d?.kind === 'menu' ? <Menu d={d} /> : d ? <Box d={d} /> : null}
      {s ? <SnackBar key={s.id} s={s} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: C.line },
  photo: { width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.band },
  title: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  itemLabel: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  danger: { color: C.danger },
  gap: { height: 8, marginHorizontal: -16, marginVertical: 6, backgroundColor: C.band },
  backdrop: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: C.scrim },
  box: { padding: 20, gap: 6, alignItems: 'center', borderRadius: R.lg, backgroundColor: C.bg },
  circle: { width: 48, height: 48, marginBottom: 4, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.band },
  circleDanger: { backgroundColor: C.dangerSoft },
  boxTitle: { fontSize: FS.large, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  boxText: { fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.sub, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 14, alignSelf: 'stretch' },
  confirmDanger: { backgroundColor: C.danger },
  snackWrap: { position: 'absolute', left: S.page, right: S.page },
  snack: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: R.md, backgroundColor: C.ink },
  snackText: { flex: 1, fontSize: FS.body, fontFamily: F.r, color: C.onAcc },
  snackAction: { fontSize: FS.body, fontFamily: F.b, color: C.accent },
});

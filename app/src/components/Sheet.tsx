import type { ReactNode } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, FS, R } from '../theme';

// 아래에서 올라오는 창의 바깥틀. 필터, 신고, 메뉴, 레시피 추가가 모두 이 틀과 같은 머리(제목, 설명, 오른쪽 글자 버튼)를 쓴다.
export default function Sheet({ visible, onClose, bottomInset, closeLabel = '닫기', title, subtitle, photo, action, children }: {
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
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={closeLabel} style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: bottomInset + 24 }]}>
        <View style={styles.grip} />
        <View style={styles.head}>
          {photo ? <Image accessibilityIgnoresInvertColors source={{ uri: photo }} style={styles.photo} /> : null}
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.title}>{title}</Text>
            {subtitle ? <Text numberOfLines={1} style={styles.sub}>{subtitle}</Text> : null}
          </View>
          {action ? (
            <Pressable accessibilityRole="button" accessibilityLabel={action.accessibilityLabel ?? action.label} hitSlop={10} onPress={action.onPress}>
              <Text style={styles.action}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
        {children}
      </View>
    </Modal>
  );
}

// 창 안에서 고르는 한 줄(왼쪽 그림, 이름, 작은 설명). 메뉴와 레시피 추가가 같은 줄을 쓴다.
export function SheetRow({ icon, label, note, danger, onPress }: {
  icon?: ReactNode;
  label: string;
  note?: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.row} onPress={onPress}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={styles.flex}>
        <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: C.scrim },
  sheet: { padding: 16, paddingTop: 10, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, backgroundColor: C.bg },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: C.grip },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: C.line },
  photo: { width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.band },
  title: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  action: { fontSize: FS.body, fontFamily: F.sb, color: C.sub },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  icon: { minWidth: 30, alignItems: 'center' },
  label: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  danger: { color: C.danger },
  note: { marginTop: 1, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

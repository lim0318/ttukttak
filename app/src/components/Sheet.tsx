import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { C, R } from '../theme';

// 아래에서 올라오는 창의 바깥틀(어두운 막, 위쪽 모서리, 손잡이). 필터, 신고, 메뉴가 모두 이 틀을 쓴다.
export default function Sheet({ visible, onClose, bottomInset, closeLabel = '닫기', children }: {
  visible: boolean;
  onClose: () => void;
  /** 휴대폰 아래 막대 높이. 맨 아래가 가려지지 않게 그만큼 띄운다. */
  bottomInset: number;
  closeLabel?: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={closeLabel} style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: bottomInset + 24 }]}>
        <View style={styles.grip} />
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: C.scrim },
  sheet: { padding: 16, paddingTop: 10, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, backgroundColor: C.bg },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: C.grip },
});

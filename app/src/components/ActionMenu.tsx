import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, FS } from '../theme';

export type MenuItem = { label: string; onPress: () => void; danger?: boolean };

// 가운데 뜨는 메뉴 창. 안드로이드 기본 알림창은 버튼을 3개까지만 보여 줘서 직접 만든다.
export default function ActionMenu({ visible, title, items, onClose }: { visible: boolean; title: string; items: MenuItem[]; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="닫기" style={styles.backdrop} onPress={onClose}>
        <View style={styles.box}>
          <Text style={styles.title}>{title}</Text>
          {[...items, { label: '닫기', onPress: () => {} }].map(item => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              style={styles.item}
              onPress={() => {
                onClose();
                item.onPress();
              }}
            >
              <Text style={[styles.label, 'danger' in item && item.danger && styles.danger]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: 'rgba(0,0,0,0.4)' },
  box: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 16, backgroundColor: C.bg },
  title: { paddingVertical: 10, fontSize: FS.large, fontFamily: F.b, color: C.ink },
  item: { paddingVertical: 13 },
  label: { fontSize: FS.lead, fontFamily: F.sb, color: C.acc },
  danger: { color: C.danger },
});

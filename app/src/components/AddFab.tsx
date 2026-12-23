import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FAB_BOTTOM, FAB_SIZE } from '../flow/bottomSpace';
import { C, F, FS } from '../theme';
import Icon from './Icon';
import { useKeyboardShown } from './useKeyboardShown';

// 홈 오른쪽 아래의 "레시피 추가" 알약 버튼. 아래 막대 바로 위에 놓이고, 키보드가 올라오면 숨는다.
export default function AddFab({ onPress }: { onPress: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const typing = useKeyboardShown();
  if (typing) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="레시피 추가" style={[styles.fab, { bottom: bottom + FAB_BOTTOM }]} onPress={onPress}>
      <Icon name="plus" size={20} weight="bold" color={C.ink} />
      <Text style={styles.text} maxFontSizeMultiplier={1.2}>레시피 추가</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', right: 16, height: FAB_SIZE, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 16, paddingRight: 20,
    borderRadius: FAB_SIZE / 2, backgroundColor: C.accent, elevation: 4,
  },
  text: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
});

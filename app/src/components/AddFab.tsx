import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FAB_BOTTOM, FAB_SIZE } from '../flow/bottomSpace';
import { C } from '../theme';
import Icon from './Icon';
import { useKeyboardShown } from './useKeyboardShown';
import { Press } from './motion';

// 홈 오른쪽 아래의 "레시피 추가" 동그란 + 버튼. 아래 막대 바로 위에 놓이고, 키보드가 올라오면 숨는다.
export default function AddFab({ onPress }: { onPress: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const typing = useKeyboardShown();
  if (typing) return null;
  return (
    <Press accessibilityRole="button" accessibilityLabel="레시피 추가" style={[styles.fab, { bottom: bottom + FAB_BOTTOM }]} onPress={onPress}>
      <Icon name="plus" size={26} weight="bold" color={C.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', right: 16, width: FAB_SIZE, height: FAB_SIZE, alignItems: 'center', justifyContent: 'center',
    borderRadius: FAB_SIZE / 2, backgroundColor: C.accent, elevation: 4,
  },
});

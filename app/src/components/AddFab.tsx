import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import Icon from './Icon';

// 홈 오른쪽 아래의 동그란 + 버튼. 떠 있는 아래 막대 바로 위에 놓이고, 키보드가 올라오면 숨는다.
export default function AddFab({ onPress }: { onPress: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (typing) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="레시피 추가" style={[styles.fab, { bottom: bottom + 12 + 54 + 14 }]} onPress={onPress}>
      <Icon name="plus" size={28} weight="bold" color={C.onAcc} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', right: 16, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.acc, elevation: 8, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
});

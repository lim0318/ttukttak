import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, F } from '../theme';

type Props = { title: string; onPress: () => void; disabled?: boolean; kind?: 'main' | 'sub'; style?: StyleProp<ViewStyle> };

export default function Button({ title, onPress, disabled, kind = 'main', style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={[styles.base, kind === 'main' ? styles.main : styles.sub, disabled && styles.off, style]}
    >
      <Text style={[styles.label, kind === 'sub' && styles.subLabel]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  main: { backgroundColor: C.acc },
  sub: { backgroundColor: C.soft },
  off: { opacity: 0.35 },
  label: { fontSize: 18, fontFamily: F.b, color: C.onAcc },
  subLabel: { color: C.ink, fontSize: 15, fontFamily: F.sb },
});

import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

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
  base: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  main: { backgroundColor: '#d9480f' },
  sub: { backgroundColor: '#f1f3f5' },
  off: { opacity: 0.35 },
  label: { fontSize: 18, fontWeight: '700', color: '#fff' },
  subLabel: { color: '#212529', fontSize: 15 },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: 'main' | 'sub';
  /** lg: 보통 버튼, xl: 요리 중에 누르는 큰 버튼 */
  size?: 'lg' | 'xl';
  /** 글자 앞에 붙는 그림 */
  icon?: ReactNode;
  /** 길면 두 줄이 되지 않고 끝을 …로 줄인다 */
  oneLine?: boolean;
  style?: StyleProp<ViewStyle>;
};

// 앱의 모든 글자 버튼은 이 하나로 만든다. 모양을 바꾸려면 여기만 고친다.
export default function Button({ title, onPress, disabled, kind = 'main', size = 'lg', icon, oneLine, style }: Props) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={[styles.base, size === 'xl' && styles.xl, kind === 'main' ? styles.main : styles.sub, disabled && styles.off, style]}
    >
      {icon}
      <Text numberOfLines={oneLine ? 1 : undefined} ellipsizeMode="tail" style={[styles.label, size === 'xl' && styles.labelXl, kind === 'sub' && styles.subLabel]}>{title}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, flexDirection: 'row', gap: 10, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  xl: { minHeight: 56 },
  main: { backgroundColor: C.acc },
  sub: { backgroundColor: C.band },
  off: { opacity: 0.35 },
  label: { flexShrink: 1, fontSize: FS.lead, fontFamily: F.b, color: C.onAcc },
  labelXl: { fontSize: FS.large },
  subLabel: { color: C.ink, fontFamily: F.sb },
});

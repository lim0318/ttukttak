import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, DARK, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  /** accent 는 화면에서 가장 먼저 눌러야 하는 것. 요리를 시작하는 버튼은 MakeButton 이다. light 는 검은 화면에서 그 자리를 맡는 흰 버튼 */
  kind?: 'main' | 'sub' | 'accent' | 'dark' | 'danger' | 'light';
  /** sm: 목록 줄 안의 작은 버튼, lg: 보통 버튼, xl: 요리 중에 누르는 큰 버튼 */
  size?: 'sm' | 'lg' | 'xl';
  /** 글자 앞에 붙는 그림 */
  icon?: ReactNode;
  /** 길면 두 줄이 되지 않고 끝을 …로 줄인다 */
  oneLine?: boolean;
  /** 글자만으로 무엇의 버튼인지 모를 때(목록 줄) 읽어 주는 이름 */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

// 앱의 모든 글자 버튼은 이 하나로 만든다. 모양을 바꾸려면 여기만 고친다.
export default function Button({ title, onPress, disabled, kind = 'main', size = 'lg', icon, oneLine, accessibilityLabel, style }: Props) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      hitSlop={size === 'sm' ? 6 : undefined}
      style={[styles.base, size === 'xl' && styles.xl, size === 'sm' && styles.sm, styles[kind], disabled && (kind === 'dark' ? styles.offDark : styles.off), style]}
    >
      {icon}
      <Text numberOfLines={oneLine ? 1 : undefined} ellipsizeMode="tail" style={[styles.label, size === 'xl' && styles.labelXl, size === 'sm' && styles.labelSm, kind === 'sub' && styles.subLabel, kind === 'light' && styles.lightLabel, kind === 'dark' && styles.darkLabel, kind === 'danger' && styles.dangerLabel, disabled && kind !== 'dark' && styles.offLabel]}>{title}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, flexDirection: 'row', gap: 10, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  xl: { minHeight: 56 },
  sm: { minHeight: 36, paddingHorizontal: 15 },
  main: { backgroundColor: C.ink },
  sub: { backgroundColor: C.band },
  accent: { backgroundColor: C.ink },
  light: { backgroundColor: C.bg },
  dark: { backgroundColor: DARK.button },
  danger: { backgroundColor: C.danger },
  // 눌리지 않는 버튼은 어디서나 연회색 바탕에 회색 글자. 검은 화면의 버튼만 흐리게 한다.
  off: { backgroundColor: C.line },
  offDark: { opacity: 0.35 },
  offLabel: { color: C.sub },
  label: { flexShrink: 1, fontSize: FS.lead, fontFamily: F.b, color: C.onAcc },
  labelXl: { fontSize: FS.large },
  labelSm: { fontSize: FS.body - 1 },
  subLabel: { color: C.ink, fontFamily: F.sb },
  lightLabel: { color: C.ink },
  darkLabel: { color: DARK.ink, fontFamily: F.sb },
  dangerLabel: { color: C.onAcc },
});

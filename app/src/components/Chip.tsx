import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = {
  label: string;
  onPress: () => void;
  /** 골라진 상태(검정 바탕) */
  on?: boolean;
  /** fill: 회색 바탕, line: 테두리만 */
  variant?: 'fill' | 'line';
  /** 글자 앞에 붙는 작은 그림 */
  icon?: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

// 알약 모양 선택 칸. 냉장고 재료, 필터, 종류 고르기가 모두 이 하나를 쓴다.
export default function Chip({ label, onPress, on, variant = 'fill', icon, accessibilityLabel, style }: Props) {
  return (
    <Press
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={[styles.base, variant === 'fill' ? styles.fill : styles.line, on && styles.on, style]}
    >
      {icon}
      <Text style={[styles.label, on && styles.onLabel]}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.pill },
  fill: { backgroundColor: C.band },
  line: { borderWidth: 1, borderColor: C.line },
  on: { backgroundColor: C.acc, borderColor: C.acc },
  label: { fontSize: FS.body, fontFamily: F.r, color: C.ink },
  onLabel: { fontFamily: F.b, color: C.onAcc },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = {
  label: string;
  onPress: () => void;
  /** 골라진 상태(검정 바탕) */
  on?: boolean;
  /** fill: 회색 바탕, line: 테두리만, tag: 덜 둥글고 고른 것은 회색 바탕, 아닌 것은 테두리 */
  variant?: 'fill' | 'line' | 'tag';
  /** 글자 앞에 붙는 작은 그림 */
  icon?: ReactNode;
  /** 글자 뒤에 붙는 작은 그림 */
  trail?: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

// 알약 모양 선택 칸. 냉장고 재료, 필터, 종류 고르기가 모두 이 하나를 쓴다.
export default function Chip({ label, onPress, on, variant = 'fill', icon, trail, accessibilityLabel, style }: Props) {
  return (
    <Press
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={[styles.base, variant === 'fill' ? styles.fill : styles.line, variant === 'tag' ? [styles.tag, on && styles.tagOn] : on && styles.on, style]}
    >
      {icon}
      <Text style={[styles.label, on && variant !== 'tag' && styles.onLabel]}>{label}</Text>
      {trail}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.pill },
  fill: { backgroundColor: C.band },
  line: { borderWidth: 1, borderColor: C.line },
  on: { backgroundColor: C.acc, borderColor: C.acc },
  tag: { borderRadius: R.pill },
  tagOn: { backgroundColor: C.band, borderColor: C.band },
  // 글꼴에 없는 '·' 는 다른 글꼴로 그려져 칩이 키가 커지므로 줄 높이를 고정한다.
  label: { fontSize: FS.body, lineHeight: Math.round(FS.body * 1.3), fontFamily: F.r, color: C.ink },
  onLabel: { fontFamily: F.b, color: C.onAcc },
});

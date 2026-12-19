import { StyleSheet } from 'react-native';
import { C, R } from '../theme';
import { Burst, Pop, Press } from './motion';
import Icon, { type IconName } from './Icon';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** 한 변 길이. 작은 것(34 이하)은 동그랗다. */
  size?: number;
  selected?: boolean;
  /** 아이콘 색. 기본은 검정 */
  color?: string;
  filled?: boolean;
  /** 켜질 때 작은 점이 퍼진다(하트) */
  burst?: boolean;
  /** 회색 바탕 대신 흰 바탕에 이 색 테두리 */
  outline?: string;
};

// 그림만 있는 회색 버튼(하트, 장바구니, 인분 +/-).
export default function IconButton({ icon, label, onPress, size = 48, selected, color = C.ink, filled, burst, outline }: Props) {
  const small = size <= 36;
  return (
    <Press
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={[styles.base, { width: size, height: size, borderRadius: small ? size / 2 : R.md }, outline ? { backgroundColor: C.bg, borderWidth: 2, borderColor: outline } : null]}
    >
      {burst ? (
        <Burst on={!!filled} color={color}>
          <Icon name={icon} size={small ? 18 : 24} weight={filled ? 'fill' : 'regular'} color={color} />
        </Burst>
      ) : (
        <Pop on={!!filled}>
          <Icon name={icon} size={small ? 18 : 24} weight={filled ? 'fill' : 'regular'} color={color} />
        </Pop>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' },
});

import { Image, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, FS, R } from '../theme';
import { Press } from './motion';

type Props = {
  onPress: () => void;
  /** lg: 레시피 화면 아래의 큰 버튼, sm: 카드와 목록 줄 안의 작은 버튼 */
  size?: 'lg' | 'sm';
  /** 사진 위에서는 흰 바탕으로 뒤집는다 */
  light?: boolean;
  /** 글자만으로 무엇의 버튼인지 모를 때(목록 줄) 읽어 주는 이름 */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const POT_ON_DARK = require('../../assets/logo-on-dark.png');
const POT_ON_LIGHT = require('../../assets/logo-on-light.png');

// 요리를 시작하는 버튼은 어디서나 이것 하나다. 뚝딱 냄비를 넣어 다른 버튼과 구별한다.
export default function MakeButton({ onPress, size = 'lg', light, accessibilityLabel = '뚝딱 만들기', style }: Props) {
  const small = size === 'sm';
  return (
    <Press accessibilityRole="button" accessibilityLabel={accessibilityLabel} scaleTo={0.97} hitSlop={small ? 6 : undefined} style={[styles.base, small && styles.sm, light && styles.light, style]} onPress={onPress}>
      <Image accessibilityIgnoresInvertColors source={light ? POT_ON_LIGHT : POT_ON_DARK} style={small ? styles.potSm : styles.pot} />
      <Text numberOfLines={1} style={[styles.text, small && styles.textSm, light && styles.textLight]}>뚝딱 만들기</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.ink },
  sm: { height: 40, gap: 3, paddingLeft: 9, paddingRight: 13 },
  light: { backgroundColor: C.bg },
  pot: { width: 48, height: 48, marginTop: -6, marginBottom: -2 },
  potSm: { width: 30, height: 30, marginTop: -3 },
  text: { fontSize: FS.large, fontFamily: F.b, color: C.onAcc },
  textSm: { fontSize: FS.body - 1 },
  textLight: { color: C.ink },
});

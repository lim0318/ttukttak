import { StyleSheet, Text, View } from 'react-native';
import Icon from './Icon';
import { C, F, FS } from '../theme';

/** 운영자가 확인한 레시피 표시. 작은 체크와 "확인됨"만 쓴다. */
export default function VerifiedBadge({ light }: { light?: boolean }) {
  const color = light ? C.verifiedOnDark : C.verified;
  return (
    <View style={styles.row} accessibilityLabel="확인됨">
      <Icon name="check-circle" size={13} weight="fill" color={color} />
      <Text style={[styles.text, { color }]}>확인됨</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  text: { fontSize: FS.micro, fontFamily: F.b },
});

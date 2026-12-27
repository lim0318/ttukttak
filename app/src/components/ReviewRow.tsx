import { StyleSheet, Text, View } from 'react-native';
import { C, F, FS } from '../theme';
import Icon from './Icon';
import { Press } from './motion';

type Props = {
  name: string;
  mine?: boolean;
  stars: string;
  date: string;
  text: string;
  dimmed?: boolean;
  /** 이름이나 글을 눌러 그 사람의 후기를 본다 */
  onPress: () => void;
  onMore: () => void;
};

// 후기 한 줄. 내 것과 남의 것이 같은 모양이다.
export default function ReviewRow({ name, mine, stars, date, text, dimmed, onPress, onMore }: Props) {
  return (
    <View style={[styles.item, dimmed && styles.dimmed]}>
      <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${name} 후기`} style={styles.main} onPress={onPress}>
        <View style={styles.avatar}>
          <Text style={styles.initial}>{name.slice(0, 1)}</Text>
        </View>
        <View style={styles.flex}>
          <View style={styles.head}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            {mine ? <Text style={styles.me}>나</Text> : null}
          </View>
          <View style={styles.head}>
            <Text style={styles.stars}>{stars}</Text>
            <Text style={styles.date}>{date}</Text>
          </View>
          {text ? <Text style={styles.body}>{text}</Text> : null}
        </View>
      </Press>
      <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="후기 더보기" hitSlop={10} onPress={onMore}>
        <Icon name="more" size={26} weight="bold" color={C.sub} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line },
  dimmed: { opacity: 0.5 },
  main: { flex: 1, flexDirection: 'row', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.group },
  initial: { fontSize: FS.body, fontFamily: F.b, color: C.sub },
  flex: { flex: 1, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontSize: FS.body, fontFamily: F.b, color: C.ink },
  me: { fontSize: FS.caption, fontFamily: F.b, color: C.sub, backgroundColor: C.group, borderRadius: 6, paddingHorizontal: 6, overflow: 'hidden' },
  stars: { fontSize: FS.body, color: C.star },
  date: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  body: { fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.ink },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, lift, R, S, FS } from '../theme';

type Props = {
  title?: string;
  note?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// 흰 바탕 위에 그림자로 떠 있는 흰 카드. 소제목이 있으면 맨 위에 굵게 나온다.
export default function Card({ title, note, children, style }: Props) {
  return (
    <View style={[styles.card, style]}>
      {title ? (
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: S.page, marginBottom: 10, padding: 14, borderRadius: R.lg, backgroundColor: C.bg, ...lift },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  title: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

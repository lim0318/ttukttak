import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, R, S, FS } from '../theme';

type Props = {
  title?: string;
  note?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  plain?: boolean;
};

// 가는 테두리 상자. 소제목이 있으면 맨 위에 굵게 나온다. plain 은 상자 없이 소제목과 내용만 둔다.
export default function Card({ title, note, children, style, plain }: Props) {
  return (
    <View style={[styles.card, plain && styles.plain, style]}>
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
  card: { marginHorizontal: S.page, marginBottom: 10, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: C.line },
  plain: { paddingHorizontal: 0, paddingVertical: 8, borderWidth: 0, borderRadius: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  title: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

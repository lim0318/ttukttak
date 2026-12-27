import { StyleSheet, Text, View } from 'react-native';
import { C, F, FS, R } from '../theme';
import Button from './Button';
import { keepWords } from './keepWords';
import { Skeleton } from './motion';

/** 큰 카드의 뼈대. 불러오는 동안 보여준다. */
export function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, n) => (
        <View key={n} style={styles.cell}>
          <Skeleton style={styles.block} />
          <Skeleton style={styles.name} />
        </View>
      ))}
    </>
  );
}

/** 인기 요리를 못 받았을 때. "아직 없어요"와 다르게 다시 불러올 길을 둔다. */
export function PopularFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.failed}>
      <Text style={styles.text}>{keepWords('인기 요리를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.')}</Text>
      <Button title="다시 시도" kind="light" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { width: '100%', paddingHorizontal: 20, paddingBottom: 26 },
  block: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16 },
  name: { width: '55%', height: 14, marginTop: 10, borderRadius: 7 },
  failed: { alignItems: 'center', gap: 16, margin: 12, paddingVertical: 40, paddingHorizontal: 20, borderRadius: R.xl, backgroundColor: C.group },
  text: { textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
});

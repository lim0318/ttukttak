import { StyleSheet, Text, View } from 'react-native';
import { C, F, FS } from '../theme';
import Button from './Button';
import { keepWords } from './keepWords';
import { Skeleton } from './motion';

/** 세 칸 격자의 뼈대. 불러오는 동안 보여준다. */
export function GridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, n) => (
        <View key={n} style={styles.cell}>
          <Skeleton style={styles.block} />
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
      <Button title="다시 시도" kind="sub" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { width: '33.333%', paddingHorizontal: 1, paddingBottom: 56 },
  block: { width: '100%', aspectRatio: 1 },
  failed: { alignItems: 'center', gap: 16, paddingVertical: 48, paddingHorizontal: 20 },
  text: { textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
});

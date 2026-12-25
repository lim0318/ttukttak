import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Button from './Button';
import { C, F, FS, S } from '../theme';

/** 목록 아래 끝: 다음 묶음을 받는 중이거나, 못 받았으면 다시 받는 버튼. */
export default function PopularMore({ hasMore, failed, onRetry }: { hasMore: boolean; failed: boolean; onRetry: () => void }) {
  if (!hasMore) return null;
  return (
    <View style={styles.box}>
      {failed ? (
        <>
          <Text style={styles.text}>더 불러오지 못했어요.</Text>
          <Button title="다시 불러오기" kind="sub" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={C.ink} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8, paddingVertical: 20, paddingHorizontal: S.page },
  text: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
});

import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import { canRetry, errorMessage } from '../../flow/messages';
import { keepWords } from '../../components/keepWords';
import { C, F, thumb, FS, R, S } from '../../theme';
import { FadeImage } from '../../components/motion';

// 얼마나 됐는지는 알 수 없어서, 막대가 계속 오가며 일하는 중임을 보여준다.
function Working() {
  const move = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(move, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [move]);
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.bar, { transform: [{ translateX: move.interpolate({ inputRange: [0, 1], outputRange: [-120, 300] }) }] }]} />
    </View>
  );
}

export default function Analyze() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const job = useSyncExternalStore(subscribeJobs, getJobs).find(j => j.videoId === videoId);
  const done = job?.status === 'done';

  useEffect(() => {
    startJob(db, videoId);
  }, [db, videoId]);

  // 가져오는 중에 다른 화면이 위에 열렸으면, 이 화면으로 돌아왔을 때 이동한다.
  useFocusEffect(
    useCallback(() => {
      if (done) router.replace(`/recipe/${videoId}`);
    }, [done, router, videoId]),
  );

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const failed = job?.status === 'error';

  return (
    <View style={styles.screen}>
      <Card style={styles.card}>
        <FadeImage style={styles.photo} source={{ uri: thumb(videoId) }} />
        <View style={styles.body}>
          {failed ? (
            <Text style={styles.title}>{keepWords(errorMessage(job.error))}</Text>
          ) : (
            <>
              <Image accessibilityIgnoresInvertColors source={require('../../../assets/logo-on-light.png')} style={styles.mark} />
              <Text style={styles.title}>레시피를 정리하고 있어요</Text>
              <Text style={styles.sub}>몇 분 걸릴 수 있어요. 뒤로 가도 계속돼요.</Text>
              <Working />
            </>
          )}
        </View>
      </Card>
      {failed ? (
        canRetry(job.error) ? (
          <>
            <Button title="다시 시도" onPress={() => startJob(db, videoId)} style={styles.main} />
            <Button title="돌아가기" kind="sub" onPress={leave} style={styles.main} />
          </>
        ) : (
          <Button title="돌아가기" onPress={leave} style={styles.main} />
        )
      ) : (
        <>
          <Button title="뒤에서 계속하기" onPress={leave} style={styles.main} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="가져오기 취소"
            style={styles.cancel}
            onPress={() => {
              cancelJob(videoId);
              leave();
            }}
          >
            <Text style={styles.cancelText}>가져오기 취소</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 8, paddingBottom: 40, backgroundColor: C.page },
  card: { padding: 0, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: C.band },
  body: { padding: 16, gap: 6, alignItems: 'center' },
  mark: { width: 72, height: 72 },
  title: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  sub: { fontSize: FS.caption, fontFamily: F.r, color: C.sub, textAlign: 'center' },
  track: { alignSelf: 'stretch', height: 6, marginTop: 8, borderRadius: 3, overflow: 'hidden', backgroundColor: C.band },
  bar: { width: 120, height: 6, borderRadius: 3, backgroundColor: C.acc },
  main: { marginHorizontal: S.page, borderRadius: R.md },
  cancel: { alignItems: 'center', paddingVertical: 12 },
  cancelText: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
});

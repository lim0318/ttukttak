import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Button from '../../components/Button';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import { errorMessage } from '../../flow/messages';
import { C, F } from '../../theme';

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

  return (
    <View style={styles.screen}>
      {job?.status === 'error' ? (
        <>
          <Text style={styles.text}>{errorMessage(job.error)}</Text>
          <Button title="다시 시도" onPress={() => startJob(db, videoId)} />
          <Button title="돌아가기" kind="sub" onPress={leave} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={C.acc} />
          <Text style={styles.text}>
            영상을 보면서 레시피를 정리하고 있어요. 몇 분 걸릴 수 있고, 뒤로 가도 계속돼요.
          </Text>
          <Button title="뒤에서 계속하기" kind="sub" onPress={leave} />
          <Button
            title="가져오기 취소"
            kind="sub"
            onPress={() => {
              cancelJob(videoId);
              leave();
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: C.bg },
  text: { fontSize: 17, textAlign: 'center', lineHeight: 27, fontFamily: F.r, color: C.ink },
});

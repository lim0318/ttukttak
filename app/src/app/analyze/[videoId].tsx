import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../../api/analyze';
import Button from '../../components/Button';
import { addRecipe } from '../../flow/addRecipe';

const MESSAGES: Record<string, string> = {
  no_server: '분석 서버가 아직 연결되지 않았어요.',
  offline: '인터넷 연결을 확인해 주세요.',
  timeout: '분석이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.',
  quota: '오늘 쓸 수 있는 분석 횟수를 다 썼어요.',
  daily_limit: '오늘 쓸 수 있는 분석 횟수를 다 썼어요.',
  not_public: '비공개이거나 볼 수 없는 영상이에요.',
  not_cooking: '요리 영상이 아닌 것 같아요.',
  unauthorized: '앱 설정이 서버와 맞지 않아요.',
  busy: '분석 서버가 붐벼요. 잠시 후 다시 시도해 주세요.',
};

export default function Analyze() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState(false);

  // 분석 중에 다른 화면이 위에 열렸으면, 이 화면으로 돌아왔을 때 이동한다.
  useFocusEffect(
    useCallback(() => {
      if (done) router.replace(`/recipe/${videoId}`);
    }, [done, router, videoId]),
  );

  useEffect(() => {
    const controller = new AbortController();
    setError(undefined);
    const request = process.env.EXPO_PUBLIC_API_URL ? undefined : async () => Promise.reject(new ApiError('no_server'));
    addRecipe(db, videoId, controller.signal, request).then(
      result => {
        if (result !== 'cancelled') setDone(true);
      },
      e => setError(e instanceof ApiError ? e.code : 'analysis_failed'),
    );
    return () => controller.abort();
  }, [db, videoId, attempt]);

  return (
    <View style={styles.screen}>
      {error ? (
        <>
          <Text style={styles.text}>{MESSAGES[error] ?? '분석에 실패했어요.'}</Text>
          <Button title="다시 시도" onPress={() => setAttempt(attempt + 1)} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" />
          <Text style={styles.text}>영상을 보고 레시피를 정리하고 있어요. 몇 분 걸릴 수 있어요.</Text>
        </>
      )}
      <Button title="돌아가기" kind="sub" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: '#fff' },
  text: { fontSize: 18, textAlign: 'center', lineHeight: 28 },
});

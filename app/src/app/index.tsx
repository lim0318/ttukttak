import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../components/Button';
import Chips from '../components/Chips';
import { confirmDelete } from '../components/confirmDelete';
import { deleteRecipe, listRecipes } from '../db/recipes';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../flow/jobs';
import { errorMessage } from '../flow/messages';
import { CATEGORIES, categoryOf } from '../shared/category';
import { routeForShare } from '../flow/share';
import type { Recipe } from '../shared/recipe';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { error } = useLocalSearchParams<{ error?: string }>();
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  const [category, setCategory] = useState('전체');
  const jobs = useSyncExternalStore(subscribeJobs, getJobs);
  const pending = jobs.filter(j => j.status !== 'done');
  const finished = jobs.length - pending.length;

  const reload = useCallback(() => {
    listRecipes(db).then(setRecipes);
  }, [db]);

  // 화면에 올 때와, 보고 있는 동안 분석이 끝났을 때 다시 읽는다.
  useFocusEffect(useCallback(() => reload(), [reload, finished]));

  const shown = category === '전체' ? recipes : recipes.filter(r => categoryOf(r) === category);

  const paste = async () => router.push(routeForShare(await Clipboard.getStringAsync()));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {error === 'not_youtube' && <Text style={styles.error}>유튜브 링크가 아니에요.</Text>}
      {pending.map(job => (
        <View key={job.videoId} style={styles.job}>
          <Pressable style={styles.text} onPress={() => router.push(`/analyze/${job.videoId}`)}>
            <Text style={styles.title}>{job.status === 'running' ? '분석 중…' : '분석 실패'}</Text>
            <Text style={styles.channel}>
              {job.status === 'error' ? errorMessage(job.error) : `youtu.be/${job.videoId}`}
            </Text>
          </Pressable>
          {job.status === 'error' && <Button title="다시 시도" kind="sub" onPress={() => startJob(db, job.videoId)} />}
          <Button title={job.status === 'running' ? '취소' : '닫기'} kind="sub" onPress={() => cancelJob(job.videoId)} />
        </View>
      ))}
      <Chips options={['전체', ...CATEGORIES]} selected={category} onSelect={setCategory} />
      <FlatList
        data={shown}
        keyExtractor={r => r.videoId}
        ListEmptyComponent={<Text style={styles.empty}>유튜브에서 요리 영상을 공유하거나, 링크를 복사해 붙여넣어 보세요.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.item} onPress={() => router.push(`/recipe/${item.videoId}`)}>
            <Image style={styles.thumb} source={{ uri: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg` }} />
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.channel}>{item.channel}</Text>
              <Text style={styles.channel}>{categoryOf(item)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="삭제"
              hitSlop={8}
              onPress={() => confirmDelete(item.title, () => deleteRecipe(db, item.videoId).then(reload))}
            >
              <Text style={styles.remove}>삭제</Text>
            </Pressable>
          </Pressable>
        )}
      />
      <Button title="링크 붙여넣기" onPress={paste} style={styles.paste} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  error: { padding: 12, color: '#c92a2a', fontSize: 16 },
  empty: { padding: 32, fontSize: 17, color: '#868e96', textAlign: 'center', lineHeight: 26 },
  item: { flexDirection: 'row', padding: 12, gap: 12 },
  thumb: { width: 120, height: 90, borderRadius: 8, backgroundColor: '#f1f3f5' },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 17, fontWeight: '700' },
  channel: { color: '#868e96' },
  paste: { margin: 12, minHeight: 56 },
  job: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: '#fff4e6' },
  remove: { color: '#c92a2a', fontSize: 15, padding: 4 },
});

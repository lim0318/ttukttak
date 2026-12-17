import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import Chips from '../../components/Chips';
import RecipeCell from '../../components/RecipeCell';
import { recipeMenu } from '../../components/recipeMenu';
import { TAB_SPACE } from '../../components/TabBar';
import TopTabs from '../../components/TopTabs';
import { listStates, type RecipeState } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { homeList } from '../../flow/homeList';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import { errorMessage } from '../../flow/messages';
import { CATEGORIES, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { youtubeSearchUrl } from '../../shared/youtube';
import { C, F } from '../../theme';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { error } = useLocalSearchParams<{ error?: string }>();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [states, setStates] = useState<Record<string, RecipeState>>({});
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('전체');
  const [cuisine, setCuisine] = useState('전체');
  const jobs = useSyncExternalStore(subscribeJobs, getJobs);
  const pending = jobs.filter(j => j.status !== 'done');
  const finished = jobs.length - pending.length;

  const reload = useCallback(() => {
    listRecipes(db).then(setRecipes);
    listStates(db).then(setStates);
  }, [db]);

  // 화면에 올 때와, 보고 있는 동안 가져오기가 끝났을 때 다시 읽는다.
  useFocusEffect(useCallback(() => reload(), [reload, finished]));

  // 저장해 둔 나라만 보여준다. 고른 나라의 레시피가 다 없어지면 전체로 돌아간다.
  const cuisines = CUISINES.filter(c => recipes.some(r => cuisineOf(r) === c));
  const picked = cuisines.some(c => c === cuisine) ? cuisine : '전체';
  const all = homeList(recipes, query, category, picked);

  const open = (r: Recipe) => router.push(`/recipe/${r.videoId}`);
  const menu = (r: Recipe) => recipeMenu(db, r, !!states[r.videoId]?.favorite, reload);

  return (
    <View style={[styles.screen, { paddingTop: top + 8 }]}>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Feather name="search" size={19} color={C.sub} />
          <TextInput
            style={styles.input}
            placeholder="요리 이름이나 재료"
            placeholderTextColor={C.sub}
            value={query}
            onChangeText={setQuery}
          />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="레시피 추가" hitSlop={8} onPress={() => router.push('/add')}>
          <Feather name="plus" size={28} color={C.ink} />
        </Pressable>
      </View>
      {recipes.length > 0 && (
        <TopTabs
          options={['모든 종류', ...CATEGORIES]}
          selected={category === '전체' ? '모든 종류' : category}
          onSelect={name => setCategory(name === '모든 종류' ? '전체' : name)}
        />
      )}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error === 'not_youtube' && <Text style={styles.error}>유튜브 링크가 아니에요.</Text>}
        {pending.map(job => (
          <View key={job.videoId} style={styles.job}>
            <Pressable style={styles.flex} onPress={() => router.push(`/analyze/${job.videoId}`)}>
              <Text style={styles.jobTitle}>{job.status === 'running' ? '레시피 정리하는 중' : '가져오지 못했어요'}</Text>
              <Text style={styles.jobSub}>
                {job.status === 'error' ? errorMessage(job.error) : `youtu.be/${job.videoId}`}
              </Text>
            </Pressable>
            {job.status === 'error' && <Button title="다시 시도" kind="sub" onPress={() => startJob(db, job.videoId)} />}
            <Button title={job.status === 'running' ? '취소' : '닫기'} kind="sub" onPress={() => cancelJob(job.videoId)} />
          </View>
        ))}
        {cuisines.length > 1 && (
          <View style={styles.cuisines}>
            <Chips
              options={['모든 나라', ...cuisines]}
              selected={picked === '전체' ? '모든 나라' : picked}
              onSelect={name => setCuisine(name === '모든 나라' ? '전체' : name)}
            />
          </View>
        )}
        <View style={styles.grid}>
          {all.map(r => (
            <RecipeCell key={r.videoId} recipe={r} onPress={() => open(r)} onLongPress={() => menu(r)} />
          ))}
        </View>
        {all.length === 0 && (
          <Text style={styles.empty}>
            {recipes.length === 0
              ? "유튜브에서 요리 영상을 공유하거나\n+ 를 눌러 링크를 붙여넣어 보세요."
              : '찾는 레시피가 없어요.'}
          </Text>
        )}
        {!!query.trim() && (
          <Button
            title={`유튜브에서 '${query.trim()}' 찾기`}
            kind="sub"
            style={styles.youtube}
            onPress={() => Linking.openURL(youtubeSearchUrl(query))}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderRadius: 12, backgroundColor: C.band },
  input: { flex: 1, paddingVertical: 9, fontSize: 15, fontFamily: F.r, color: C.ink },
  content: { paddingBottom: TAB_SPACE },
  cuisines: { paddingHorizontal: 12 },
  error: { padding: 20, paddingBottom: 4, color: C.danger, fontSize: 15, fontFamily: F.r },
  job: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 12, padding: 14, borderRadius: 8, backgroundColor: C.band },
  flex: { flex: 1 },
  jobTitle: { fontSize: 16, fontFamily: F.sb, color: C.ink },
  jobSub: { fontSize: 13, fontFamily: F.r, color: C.sub },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 1 },
  empty: { paddingVertical: 48, paddingHorizontal: 20, textAlign: 'center', fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub },
  youtube: { marginHorizontal: 16, marginTop: 20 },
});

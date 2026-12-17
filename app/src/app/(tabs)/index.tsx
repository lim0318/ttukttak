import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from '../../components/Button';
import CuisineTiles from '../../components/CuisineTiles';
import RecipeCard from '../../components/RecipeCard';
import { recipeMenu } from '../../components/recipeMenu';
import TopBar from '../../components/TopBar';
import TopTabs from '../../components/TopTabs';
import { useShop } from '../../components/useShop';
import { listStates, type RecipeState } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { homeSections } from '../../flow/homeList';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import { errorMessage } from '../../flow/messages';
import { CATEGORIES, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { youtubeSearchUrl } from '../../shared/youtube';
import { C, F, thumb } from '../../theme';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const shop = useShop(db);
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
  const { recent, all } = homeSections(recipes, states, query, category, picked);

  const open = (r: Recipe) => router.push(`/recipe/${r.videoId}`);
  const menu = (r: Recipe) => recipeMenu(db, r, !!states[r.videoId]?.favorite, reload);

  const card = (r: Recipe) => (
    <RecipeCard
      key={r.videoId}
      recipe={r}
      style={styles.cell}
      onPress={() => open(r)}
      onLongPress={() => menu(r)}
      onAdd={() => shop(r, states[r.videoId])}
    />
  );
  const tiles = [
    { name: '모든 나라' },
    ...cuisines.map(name => ({ name, videoId: recipes.find(r => cuisineOf(r) === name)?.videoId })),
  ];

  return (
    <View style={styles.screen}>
      <TopBar title="뚝딱">
        <View style={styles.search}>
          <Feather name="search" size={19} color={C.sub} />
          <TextInput
            style={styles.input}
            placeholder="요리 이름이나 재료로 찾기"
            placeholderTextColor={C.sub}
            value={query}
            onChangeText={setQuery}
          />
        </View>
      </TopBar>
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
        {recent && (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={`이어서 보기: ${displayName(recent)}`} onPress={() => open(recent)} onLongPress={() => menu(recent)}>
              <Image style={styles.hero} source={{ uri: thumb(recent.videoId) }} />
              <View style={styles.heroText}>
                <View style={styles.flex}>
                  <Text style={styles.heroLabel}>최근에 본 요리</Text>
                  <Text style={styles.heroName} numberOfLines={2}>{displayName(recent)}</Text>
                </View>
                <Feather name="chevron-right" size={22} color={C.sub} />
              </View>
            </Pressable>
            <View style={styles.band} />
          </>
        )}
        {cuisines.length > 1 && (
          <CuisineTiles
            tiles={tiles}
            selected={picked === '전체' ? '모든 나라' : picked}
            onSelect={name => setCuisine(name === '모든 나라' ? '전체' : name)}
          />
        )}
        {recipes.length > 0 && <Text style={styles.heading}>{`저장한 요리 ${all.length}`}</Text>}
        <View style={styles.grid}>{all.map(card)}</View>
        {all.length === 0 && (
          <Text style={styles.empty}>
            {recipes.length === 0
              ? "유튜브에서 요리 영상을 공유하거나\n'레시피 추가'에 링크를 붙여넣어 보세요."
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
      <Pressable accessibilityRole="button" accessibilityLabel="레시피 추가" style={styles.fab} onPress={() => router.push('/add')}>
        <Feather name="plus" size={20} color={C.onAcc} />
        <Text style={styles.fabText}>레시피 추가</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingBottom: 90 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: C.bg },
  input: { flex: 1, paddingVertical: 10, fontSize: 15, fontFamily: F.r, color: C.ink },
  error: { padding: 20, paddingBottom: 4, color: C.danger, fontSize: 15, fontFamily: F.r },
  job: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 16, marginBottom: 0, padding: 14, borderRadius: 8, backgroundColor: C.band },
  flex: { flex: 1 },
  jobTitle: { fontSize: 16, fontFamily: F.sb, color: C.ink },
  jobSub: { fontSize: 13, fontFamily: F.r, color: C.sub },
  hero: { width: '100%', aspectRatio: 16 / 9, backgroundColor: C.band },
  heroText: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  heroLabel: { fontSize: 13, fontFamily: F.sb, color: C.acc },
  heroName: { marginTop: 2, fontSize: 19, lineHeight: 26, fontFamily: F.b, color: C.ink },
  band: { height: 8, backgroundColor: C.band },
  heading: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, fontSize: 19, fontFamily: F.b, color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 16, rowGap: 24 },
  cell: { width: '48.5%' },
  empty: { paddingVertical: 48, paddingHorizontal: 20, textAlign: 'center', fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub },
  youtube: { marginHorizontal: 16, marginTop: 20 },
  fab: {
    position: 'absolute', right: 16, bottom: 16, height: 52, paddingHorizontal: 20, borderRadius: 26,
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.acc, elevation: 4,
  },
  fabText: { fontSize: 16, fontFamily: F.b, color: C.onAcc },
});

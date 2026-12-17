import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import Chips from '../../components/Chips';
import { confirmDelete } from '../../components/confirmDelete';
import RecipeCard from '../../components/RecipeCard';
import { listStates, setState, type RecipeState } from '../../db/meta';
import { deleteRecipe, listRecipes } from '../../db/recipes';
import { homeSections } from '../../flow/homeList';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import { errorMessage } from '../../flow/messages';
import { CATEGORIES, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { C, F } from '../../theme';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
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
  const { recent, favorites, all } = homeSections(recipes, states, query, category, picked);

  const open = (r: Recipe) => router.push(`/recipe/${r.videoId}`);
  const menu = (r: Recipe) => {
    const favorite = !!states[r.videoId]?.favorite;
    Alert.alert(displayName(r), undefined, [
      {
        text: favorite ? '즐겨찾기 빼기' : '즐겨찾기',
        onPress: () => setState(db, r.videoId, { favorite: !favorite }).then(reload),
      },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => confirmDelete(displayName(r), () => deleteRecipe(db, r.videoId).then(reload)),
      },
      { text: '닫기', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <Text style={styles.brand}>뚝딱</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="레시피 추가"
            style={styles.plus}
            onPress={() => router.push('/add')}
          >
            <Feather name="plus" size={24} color={C.onAcc} />
          </Pressable>
        </View>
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
            <Text style={styles.heading}>최근에 본 요리</Text>
            <RecipeCard big recipe={recent} onPress={() => open(recent)} onLongPress={() => menu(recent)} />
          </>
        )}
        {favorites.length > 0 && (
          <>
            <Text style={styles.heading}>즐겨찾기</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
              {favorites.map(r => (
                <RecipeCard key={r.videoId} recipe={r} style={styles.small} onPress={() => open(r)} onLongPress={() => menu(r)} />
              ))}
            </ScrollView>
          </>
        )}
        {cuisines.length > 1 && (
          <Chips
            options={['모든 나라', ...cuisines]}
            selected={picked === '전체' ? '모든 나라' : picked}
            onSelect={name => setCuisine(name === '모든 나라' ? '전체' : name)}
          />
        )}
        {recipes.length > 0 && (
          <Chips
            options={['모든 종류', ...CATEGORIES]}
            selected={category === '전체' ? '모든 종류' : category}
            onSelect={name => setCategory(name === '모든 종류' ? '전체' : name)}
          />
        )}
        <View style={styles.grid}>
          {all.map(r => (
            <RecipeCard key={r.videoId} recipe={r} style={styles.cell} onPress={() => open(r)} onLongPress={() => menu(r)} />
          ))}
        </View>
        {all.length === 0 && (
          <Text style={styles.empty}>
            {recipes.length === 0
              ? '유튜브에서 요리 영상을 공유하거나\n+ 를 눌러 링크를 붙여넣어 보세요.'
              : '찾는 레시피가 없어요.'}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingTop: 12, gap: 10 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 26, fontFamily: F.b, color: C.ink },
  plus: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.acc, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, borderRadius: 12, backgroundColor: C.soft },
  input: { flex: 1, paddingVertical: 12, fontSize: 15, fontFamily: F.r, color: C.ink },
  error: { color: C.danger, fontSize: 15, fontFamily: F.r },
  job: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 12, backgroundColor: C.soft },
  flex: { flex: 1 },
  jobTitle: { fontSize: 16, fontFamily: F.sb, color: C.ink },
  jobSub: { fontSize: 13, fontFamily: F.r, color: C.sub },
  heading: { marginTop: 10, fontSize: 17, fontFamily: F.b, color: C.ink },
  shelf: { gap: 12 },
  small: { width: 150 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  cell: { width: '48%' },
  empty: { paddingVertical: 40, textAlign: 'center', fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub },
});

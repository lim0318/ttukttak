import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AddFab from '../../components/AddFab';
import AddSheet from '../../components/AddSheet';
import Button from '../../components/Button';
import { confirmRemove } from '../../components/confirmRemove';
import PopularRow from '../../components/PopularRow';
import { fetchPopular, markSaved, type PopularItem } from '../../api/community';
import { heartPopular } from '../../flow/popularHeart';
import { fetchPreview } from '../../api/analyze';
import { CATEGORY_ICONS } from '../../components/categoryIcon';
import FilterSheet from '../../components/FilterSheet';
import Icon from '../../components/Icon';
import RecipeCell from '../../components/RecipeCell';
import { Skeleton } from '../../components/motion';
import { recipeMenu } from '../../components/recipeMenu';
import { useTabSpace } from '../../components/TabBar';
import YoutubeMark from '../../components/YoutubeMark';
import TextTabs from '../../components/TextTabs';
import TopTabs from '../../components/TopTabs';
import { listStates, setState, type RecipeState } from '../../db/meta';
import { listRecipes, saveRecipe } from '../../db/recipes';
import { averageRatings } from '../../db/reviews';
import { listPantry } from '../../db/shopping';
import { activeCount, filterAndSort, filterPopular, hotActiveCount, NO_FILTERS, NO_HOT_FILTERS, type Filters, type HotFilters } from '../../flow/filters';
import { homeList } from '../../flow/homeList';
import { popularList } from '../../flow/popularList';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import Notice from '../../components/Notice';
import { shortErrorMessage } from '../../flow/messages';
import { CATEGORIES, CUISINES, cuisineOf } from '../../shared/category';
import { canMake } from '../../shared/pantry';
import type { Recipe } from '../../shared/recipe';
import { C, F, R, FS, S, field } from '../../theme';

const ALL = 'ALL';
const FAVORITES = '관심';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const space = useTabSpace();
  const { error, cookable } = useLocalSearchParams<{ error?: string; cookable?: string }>();
  const [pantry, setPantryNames] = useState<string[]>([]);
  const [stars, setStars] = useState<Record<string, number>>({});
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [states, setStates] = useState<Record<string, RecipeState>>({});
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('전체');
  const [cuisine, setCuisine] = useState('전체');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);
  const [adding, setAdding] = useState(false);
  // 🔥를 켜면 같은 화면이 인기 요리로 바뀐다(검색창, 칩, 목록). 내 레시피와 섞이지 않게 칩 선택도 따로 둔다.
  const [hot, setHot] = useState(false);
  const [hotCategory, setHotCategory] = useState('전체');
  const [hotFilters, setHotFilters] = useState<HotFilters>(NO_HOT_FILTERS);
  const [hotCuisine, setHotCuisine] = useState('전체');
  const jobs = useSyncExternalStore(subscribeJobs, getJobs);
  const pending = jobs.filter(j => j.status !== 'done');
  const finished = jobs.length - pending.length;

  // 냉장고에서 넘어오면 골라 둔 것을 풀어야 그 개수만큼 보인다. 누를 때마다 값이 달라 다시 풀린다.
  useEffect(() => {
    if (!cookable) return;
    setQuery('');
    setCategory('전체');
    setCuisine('전체');
    setFilters({ ...NO_FILTERS, cookable: true });
  }, [cookable]);

  // 관심 탭에서 하트를 꺼도 탭을 떠날 때까지는 카드를 그대로 둬서, 실수로 눌러도 되돌릴 수 있다.
  const [held, setHeld] = useState<string[]>([]);
  const [popular, setPopular] = useState<PopularItem[]>([]);
  useFocusEffect(
    useCallback(() => {
      fetchPopular().then(setPopular);
    }, []),
  );
  const heart = (r: Recipe) => {
    const next = !states[r.videoId]?.favorite;
    // 인기 요리에서 ♡로 담은 레시피는 ♡를 끄면 내 목록에서도 빠진다.
    if (!next && r.source === 'heart') {
      confirmRemove(db, r, () => {
        markSaved(r.videoId, false);
        reload();
      });
      return;
    }
    if (!next) setHeld(h => [...h, r.videoId]);
    setStates(s => ({ ...s, [r.videoId]: { ...s[r.videoId], have: s[r.videoId]?.have ?? [], favorite: next } }));
    setState(db, r.videoId, { favorite: next });
  };

  const reload = useCallback(() => {
    listRecipes(db).then(r => {
      setRecipes(r);
      setLoaded(true);
    });
    listStates(db).then(setStates);
    listPantry(db).then(setPantryNames);
    averageRatings(db).then(setStars);
  }, [db]);

  // 화면에 올 때와, 보고 있는 동안 가져오기가 끝났을 때 다시 읽는다.
  useFocusEffect(useCallback(() => reload(), [reload, finished]));
  useEffect(() => setHeld([]), [category]);
  useFocusEffect(useCallback(() => () => setHeld([]), []));

  // 저장해 둔 나라만 보여준다. 고른 나라의 레시피가 다 없어지면 전체로 돌아간다.
  const cuisines = CUISINES.filter(c => recipes.some(r => cuisineOf(r) === c));
  const picked = cuisines.some(c => c === cuisine) ? cuisine : '전체';
  const searching = !!query.trim();
  const favorites = category === FAVORITES;
  // 찾는 동안에는 관심이나 필터로 거르지 않는다.
  const viewedAt = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, s.viewedAt]));
  const filtered = filterAndSort(homeList(recipes, '', favorites ? '전체' : category, picked), filters, { ratings: stars, viewedAt }).filter(
    r => (!favorites || states[r.videoId]?.favorite || held.includes(r.videoId)) && (!filters.cookable || canMake(r, pantry)),
  );
  const all = searching ? homeList(recipes, query, '전체') : filtered;
  const filterCount = activeCount(filters, picked);

  const hotCuisines = CUISINES.filter(c => popular.some(i => i.cuisine === c));
  const hotPicked = hotCuisines.some(c => c === hotCuisine) ? hotCuisine : '전체';
  const hotItems = filterPopular(popularList(popular, query, hotCategory), hotFilters, hotPicked);
  const badge = hot ? hotActiveCount(hotFilters, hotPicked) : filterCount;
  const open = (r: Recipe) => router.push(`/recipe/${r.videoId}`);
  const menu = (r: Recipe) => recipeMenu(db, r, !!states[r.videoId]?.favorite, reload);

  return (
    <View style={[styles.screen, { paddingTop: top + 8 }]}>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Icon name="search" size={19} color={C.ink} />
          <TextInput
            style={styles.input}
            placeholder={hot ? '인기 요리 검색' : '요리 이름이나 재료'}
            placeholderTextColor={C.sub}
            value={query}
            onChangeText={setQuery}          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="인기 요리"
          accessibilityState={{ selected: hot }}
          style={[styles.hot, hot && styles.hotOn]}
          onPress={() => setHot(h => !h)}
        >
          <Icon name="fire" size={24} weight="fill" color={C.fire} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="필터" style={styles.filter} onPress={() => setSheet(true)}>
          <Icon name="filter" size={22} color={C.ink} />
          {badge > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </Pressable>
      </View>
      {(hot || recipes.length > 0) && (
        <TopTabs
          options={hot ? [ALL, ...CATEGORIES] : [ALL, FAVORITES, ...CATEGORIES]}
          selected={(hot ? hotCategory : category) === '전체' ? ALL : hot ? hotCategory : category}
          onSelect={name => (hot ? setHotCategory : setCategory)(name === ALL ? '전체' : name)}
          icon={(name, on) =>
            name === ALL ? (
              <Icon name="all" size={24} weight={on ? 'fill' : 'regular'} color={on ? C.ink : C.sub} />
            ) : (
              <Image style={styles.emoji} source={CATEGORY_ICONS[name]} />
            )
          }
        />
      )}
      <ScrollView contentContainerStyle={{ paddingBottom: space }} keyboardShouldPersistTaps="handled">
        {error === 'not_youtube' && <Notice tone="warn" style={styles.noticeBox}>유튜브 링크가 아니에요</Notice>}
        {pending.map(job => (
          <View key={job.videoId} style={styles.job}>
            <Pressable onPress={() => router.push(`/analyze/${job.videoId}`)}>
              <View style={styles.jobHead}>
                <View style={[styles.jobDot, job.status === 'running' && styles.jobDotOn]} />
                <Text style={styles.jobTitle}>{job.status === 'running' ? '레시피 정리하는 중' : '레시피를 가져오지 못했어요'}</Text>
              </View>
              <Text style={styles.jobSub}>{job.status === 'error' ? shortErrorMessage(job.error) : `youtu.be/${job.videoId}`}</Text>
            </Pressable>
            <View style={styles.jobBtns}>
              {job.status === 'error' && <Button title="다시 시도" onPress={() => startJob(db, job.videoId)} />}
              <Button title={job.status === 'running' ? '취소' : '닫기'} kind="sub" onPress={() => cancelJob(job.videoId)} />
            </View>
          </View>
        ))}
        {!hot && filters.cookable && !searching && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="전체 보기"
            style={styles.cookable}
            onPress={() => {
              setFilters(f => ({ ...f, cookable: false }));
              router.setParams({ cookable: undefined });
            }}
          >
            <Text style={styles.cookableText}>만들 수 있는 요리만</Text>
            <Icon name="x" size={14} color={C.onAcc} />
          </Pressable>
        )}
        {!hot && cuisines.length > 1 && !searching && (
          <TextTabs
            options={[ALL, ...cuisines]}
            selected={picked === '전체' ? ALL : picked}
            onSelect={name => setCuisine(name === ALL ? '전체' : name)}
          />
        )}
        {!!query.trim() && (
          <Button
            title={`유튜브에서 '${query.trim()}' 찾기`}
            icon={<YoutubeMark />}
            oneLine
            style={styles.youtube}
            onPress={() => router.push({ pathname: '/search', params: { q: query.trim() } })}
          />
        )}
        {!hot && loaded && recipes.length === 0 && !searching && popular.length > 0 && (
          <>
            <View style={styles.emptyHome}>
              <Image accessibilityIgnoresInvertColors source={require('../../../assets/logo-on-light.png')} style={styles.emptyMark} />
              <Text style={styles.emptyTitle}>아직 레시피가 없어요</Text>
              <Text style={styles.emptyNote}>{'유튜브 링크를 공유하거나\n아래 인기 요리를 담아 보세요.'}</Text>
              <Button title="레시피 추가하기" size="lg" style={styles.emptyButton} onPress={() => setAdding(true)} />
            </View>
            <PopularRow
              items={popular}
              saved={[]}
              onOpen={item => router.push(`/recipe/${item.videoId}`)}
              onHeart={item => heartPopular(db, item, reload)}
            />
          </>
        )}
        {hot && (
          <>
            <PopularRow
              title={null}
              items={hotItems}
              saved={recipes.filter(r => r.source === 'heart' || states[r.videoId]?.favorite).map(r => r.videoId)}
              onOpen={item => router.push(`/recipe/${item.videoId}`)}
              onHeart={item => heartPopular(db, item, reload)}
            />
            {hotItems.length === 0 && <Text style={styles.empty}>{popular.length === 0 ? '아직 인기 요리가 없어요.' : '찾는 인기 요리가 없어요.'}</Text>}
          </>
        )}
        <View style={styles.grid}>
          {!hot && !loaded && [0, 1, 2, 3, 4, 5].map(n => <Skeleton key={n} style={styles.skeleton} />)}
          {(hot ? [] : all).map((r, n) => (
            <RecipeCell
              key={r.videoId}
              index={n}
              recipe={r}
              stars={stars[r.videoId]}
              ready={canMake(r, pantry)}
              favorite={!!states[r.videoId]?.favorite}
              onFavorite={() => heart(r)}
              onPress={() => open(r)}
              onLongPress={() => menu(r)}
            />
          ))}
        </View>
        {!hot && all.length === 0 && !(recipes.length === 0 && !searching && popular.length > 0) && (
          <Text style={styles.empty}>
            {recipes.length === 0
              ? "유튜브에서 요리 영상을 공유하거나\n+ 를 눌러 링크를 붙여넣어 보세요."
              : !searching && filters.cookable
                ? '지금 만들 수 있는 요리가 없어요.\n냉장고에 있는 재료를 더 골라 보세요.'
                : !searching && favorites
                  ? '레시피 화면에서 관심을 누르면 여기에 모여요.'
                  : !searching && filterCount > 0
                    ? '조건에 맞는 레시피가 없어요.\n필터를 풀어 보세요.'
                    : '찾는 레시피가 없어요.'}
          </Text>
        )}
      </ScrollView>
      {!(!hot && loaded && recipes.length === 0 && !searching && popular.length > 0) && <AddFab onPress={() => setAdding(true)} />}
      <AddSheet visible={adding} bottomInset={bottom} onClose={() => setAdding(false)} />
      <FilterSheet
        visible={sheet}
        bottomInset={bottom}
        onClose={() => setSheet(false)}
        filters={filters}
        cuisine={hot ? hotPicked : picked}
        cuisines={hot ? hotCuisines : cuisines}
        onFilters={patch => setFilters(f => ({ ...f, ...patch }))}
        onCuisine={hot ? setHotCuisine : setCuisine}
        onReset={() => {
          if (hot) {
            setHotFilters(NO_HOT_FILTERS);
            setHotCuisine('전체');
            return;
          }
          setFilters(NO_FILTERS);
          setCuisine('전체');
        }}
        count={hot ? hotItems.length : filtered.length}
        hot={hot ? { filters: hotFilters, onFilters: patch => setHotFilters(f => ({ ...f, ...patch })) } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  emoji: { width: 24, height: 24 },
  skeleton: { width: '50%', aspectRatio: 5 / 6, borderRadius: R.md, borderWidth: 3, borderColor: C.page },
  mine: { paddingHorizontal: S.page, paddingTop: 4, paddingBottom: 2, fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: S.page, paddingBottom: 6 },
  search: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, ...field },
  input: { flex: 1, paddingVertical: 0, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  hot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', ...field },
  hotOn: { backgroundColor: C.acc, borderColor: C.acc },
  filter: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', ...field },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: C.acc },
  badgeText: { fontSize: FS.micro, lineHeight: 14, fontFamily: F.b, color: C.onAcc },
  noticeBox: { marginHorizontal: S.page, marginTop: 12 },
  job: { gap: 10, marginHorizontal: S.page, marginTop: 12, padding: 14, ...field },
  jobHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jobDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.danger },
  jobDotOn: { backgroundColor: C.sub },
  jobBtns: { flexDirection: 'row', gap: 8 },
  jobTitle: { fontSize: FS.lead, fontFamily: F.sb, color: C.ink },
  jobSub: { marginTop: 3, marginLeft: 16, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 3, paddingHorizontal: 3 },
  cookable: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginLeft: 16, marginTop: 10, paddingLeft: 12, paddingRight: 10, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.acc },
  cookableText: { fontSize: FS.caption, fontFamily: F.sb, color: C.onAcc },
  emptyHome: { alignItems: 'center', paddingTop: 24, paddingBottom: 16, paddingHorizontal: 20, gap: 6 },
  emptyMark: { width: 120, height: 120 },
  emptyTitle: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.b, color: C.ink },
  emptyNote: { textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
  emptyButton: { marginTop: 10, paddingHorizontal: 28 },
  empty: { paddingVertical: 48, paddingHorizontal: 20, textAlign: 'center', fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: C.sub },
  youtube: { marginHorizontal: S.page, marginTop: 12, marginBottom: 6 },
});

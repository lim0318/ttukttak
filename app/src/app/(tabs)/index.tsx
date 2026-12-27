import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, FlatList, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keepWords } from '../../components/keepWords';
import { EMPTY_ART } from '../../components/emptyArt';
import AddFab from '../../components/AddFab';
import AddSheet from '../../components/AddSheet';
import Button from '../../components/Button';
import { useRecipesVersion } from '../../flow/recipesChanged';
import { heartPopular } from '../../flow/popularHeart';
import { fetchPreview } from '../../api/analyze';
import FilterSheet from '../../components/FilterSheet';
import Icon from '../../components/Icon';
import GridCell from '../../components/GridCell';
import { FadeImage, Press } from '../../components/motion';
import { GridSkeleton, PopularFailed } from '../../components/PopularState';
import { nearEnd, usePopular } from '../../components/usePopular';
import PopularMore from '../../components/PopularMore';
import SortSheet from '../../components/SortSheet';
import { useIsAdmin } from '../../api/admin';
import { popularAdminMenu } from '../../components/popularAdminMenu';
import { useRatings } from '../../components/useRatings';
import { recipeMenu } from '../../components/recipeMenu';
import { useTabSpace } from '../../components/TabBar';
import YoutubeMark from '../../components/YoutubeMark';
import CategoryTabs from '../../components/CategoryTabs';
import { FAB_SIZE } from '../../flow/bottomSpace';
import { listStates, type RecipeState } from '../../db/meta';
import { getRecipe, listRecipes, saveRecipe } from '../../db/recipes';
import { reviewStats } from '../../db/reviews';
import { cardStat, type CardStat } from '../../flow/cardStat';
import { listPantry } from '../../db/shopping';
import { activeCount, filterAndSort, hotActiveCount, NO_FILTERS, NO_HOT_FILTERS, popularQuery, type Filters, type HotFilters, type HotSort } from '../../flow/filters';
import { homeList } from '../../flow/homeList';
import { cancelJob, getJobs, startJob, subscribeJobs } from '../../flow/jobs';
import Notice from '../../components/Notice';
import { canRetry, shortErrorMessage } from '../../flow/messages';
import { CATEGORIES, CUISINES, cuisineOf } from '../../shared/category';
import { canMake } from '../../shared/pantry';
import { displayName } from '../../shared/title';
import type { Recipe } from '../../shared/recipe';
import { C, F, R, FS, S, thumb } from '../../theme';

const ALL = '전체';
const FAVORITES = '관심';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const space = useTabSpace();
  const { error, cookable } = useLocalSearchParams<{ error?: string; cookable?: string }>();
  const [pantry, setPantryNames] = useState<string[]>([]);
  const [mine, setMine] = useState<Record<string, CardStat>>({});
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [states, setStates] = useState<Record<string, RecipeState>>({});
  const [query, setQuery] = useState('');
  const [seeking, setSeeking] = useState(false);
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
  const [hotSort, setHotSort] = useState<HotSort>('인기순');
  const [sorting, setSorting] = useState(false);
  // 글자를 칠 때마다 서버에 묻지 않게 잠깐 멈춘 뒤의 것을 보낸다.
  const [asked, setAsked] = useState('');
  useEffect(() => {
    if (!query.trim()) return setAsked('');
    const id = setTimeout(() => setAsked(query), 300);
    return () => clearTimeout(id);
  }, [query]);
  // 검색을 연 채로 뒤로 가기를 누르면 앱을 나가지 않고 검색만 닫는다. 이 탭을 보고 있을 때만이다.
  useFocusEffect(
    useCallback(() => {
      if (!seeking) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setQuery('');
        setSeeking(false);
        return true;
      });
      return () => sub.remove();
    }, [seeking]),
  );
  const jobs = useSyncExternalStore(subscribeJobs, getJobs);
  const pending = jobs.filter(j => j.status !== 'done');
  const finished = jobs.length - pending.length;

  // 냉장고에서 넘어오면 골라 둔 것을 풀어야 그 개수만큼 보인다. 누를 때마다 값이 달라 다시 풀린다.
  useEffect(() => {
    if (!cookable) return;
    setQuery('');
    setSeeking(false);
    setCategory('전체');
    setCuisine('전체');
    setFilters({ ...NO_FILTERS, cookable: true });
  }, [cookable]);

  const hotParams = hot ? popularQuery(hotSort, hotCategory, hotCuisine, hotFilters, asked) : {};
  const { items: received, total, cuisines: served, hasMore, moreFailed, load: loadPopular, retry: retryPopular, more, remove: dropPopular } = usePopular(hotParams);
  const isAdmin = useIsAdmin();
  const popular = received ?? [];
  useFocusEffect(useCallback(() => loadPopular(), [loadPopular]));

  const reload = useCallback(() => {
    listRecipes(db).then(r => {
      setRecipes(r);
      setLoaded(true);
    });
    listStates(db).then(setStates);
    listPantry(db).then(setPantryNames);
    reviewStats(db).then(setMine);
  }, [db]);

  // 서버에 평가가 있으면 모두의 평점과 후기 수를, 없으면 내가 남긴 것을 보여 준다.
  const everyone = useRatings(recipes.map(r => r.videoId));

  // 채널 그림은 받은 것을 레시피에 저장해 두어 다른 화면과 인터넷이 없을 때도 보인다.
  // 저장이 안 되는 경우에도 되풀이하지 않게 같은 그림은 한 번만 저장한다.
  const kept = useRef(new Set<string>());
  useEffect(() => {
    const fresh = recipes.filter(r => {
      const image = everyone[r.videoId]?.channelImage;
      return image && image !== r.channelImage && !kept.current.has(r.videoId + image);
    });
    if (!fresh.length) return;
    fresh.forEach(r => kept.current.add(r.videoId + everyone[r.videoId].channelImage));
    // 그사이 지웠거나 고친 레시피를 덮어쓰지 않게 저장할 때 다시 읽는다.
    Promise.all(
      fresh.map(async r => {
        const latest = await getRecipe(db, r.videoId);
        if (latest) await saveRecipe(db, { ...latest, channelImage: everyone[r.videoId].channelImage });
      }),
    ).then(reload);
  }, [recipes, everyone]);

  // 화면에 올 때와, 보고 있는 동안 가져오기가 끝났거나 뺀 것을 되돌렸을 때 다시 읽는다.
  const restored = useRecipesVersion();
  useFocusEffect(useCallback(() => reload(), [reload, finished, restored]));

  // 저장해 둔 나라만 보여준다. 고른 나라의 레시피가 다 없어지면 전체로 돌아간다.
  const cuisines = CUISINES.filter(c => recipes.some(r => cuisineOf(r) === c));
  const picked = cuisines.some(c => c === cuisine) ? cuisine : '전체';
  const searching = !!query.trim();
  const favorites = category === FAVORITES;
  // 찾는 동안에는 관심이나 필터로 거르지 않는다.
  const viewedAt = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, s.viewedAt]));
  const ratings = Object.fromEntries(Object.entries(mine).map(([id, s]) => [id, s.avg]));
  const filtered = filterAndSort(homeList(recipes, '', favorites ? '전체' : category, picked), filters, { ratings, viewedAt }).filter(
    r => (!favorites || states[r.videoId]?.favorite) && (!filters.cookable || canMake(r, pantry)),
  );
  const server = new Map(popular.map(i => [i.videoId, i]));
  const saved = recipes.filter(r => states[r.videoId]?.favorite).map(r => r.videoId);
  const all = searching ? homeList(recipes, query, '전체') : filtered;
  const filterCount = activeCount(filters, picked);

  // 조건을 바꿔 다시 받는 동안에도 나라 칩이 사라지지 않게 마지막으로 받은 것을 둔다.
  const lastServed = useRef(served);
  if (received) lastServed.current = served;
  const hotCuisines = CUISINES.filter(c => lastServed.current.includes(c));
  const narrowed = Object.keys(hotParams).some(k => k !== 'sort');
  const badge = hot ? hotActiveCount(hotFilters, hotCuisine) : filterCount;
  // 저장한 것이 하나도 없는 처음 화면. 인기 요리를 바로 보여 주므로 고르는 것들은 숨긴다.
  const firstRun = !hot && loaded && recipes.length === 0 && !searching && popular.length > 0;
  const open = (r: Recipe) => router.push(`/recipe/${r.videoId}`);
  const menu = (r: Recipe) => recipeMenu(db, r, !!states[r.videoId]?.favorite, reload);

  const filterButton = (
    <Press accessibilityRole="button" accessibilityLabel="필터" style={styles.tool} onPress={() => setSheet(true)}>
      <Icon name="filter" size={23} color={C.ink} />
      {badge > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
    </Press>
  );

  // 빈 화면의 제목과 그 아래 한 줄
  const [emptyTitle, emptyLine] =
    recipes.length === 0
      ? ['아직 레시피가 없어요', '+를 눌러 링크를 넣어 보세요.']
      : !searching && filters.cookable
        ? ['지금 만들 수 있는 요리가 없어요', '냉장고에 재료를 더 넣어 보세요.']
        : !searching && favorites
          ? ['아직 관심 요리가 없어요', '관심을 누른 요리가 모여요.']
          : !searching && filterCount > 0
            ? ['조건에 맞는 레시피가 없어요', '필터를 풀어 보세요.']
            : ['찾는 레시피가 없어요', ''];

  return (
    <View style={[styles.screen, { paddingTop: top + 8 }]}>
      {firstRun || seeking ? (
        <View style={[styles.searchRow, !firstRun && styles.searchRowTool]}>
          <View style={styles.search}>
            <Icon name="search" size={21} color={C.ink} />
            <TextInput
              style={styles.input}
              placeholder={hot ? '인기 요리 검색' : '요리 이름이나 재료'}
              placeholderTextColor={C.idle}
              value={query}
              // 첫 화면에서 글자를 치면 검색 상태로 넘어간다. 안 그러면 입력칸이 사라진다.
              onChangeText={t => { setQuery(t); if (firstRun) setSeeking(true); }}
              autoFocus={seeking}
            />
            {seeking && (
              <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="검색 닫기" hitSlop={10} onPress={() => { setQuery(''); setSeeking(false); }}>
                <Icon name="x" size={20} color={C.sub} />
              </Press>
            )}
          </View>
          {!firstRun && filterButton}
        </View>
      ) : (
        <View style={styles.head}>
          <Image accessibilityLabel="뚝딱" accessibilityIgnoresInvertColors source={require('../../../assets/wordmark.png')} style={styles.logo} />
          <View style={styles.modes}>
            {([['내 레시피', false], ['인기 요리', true]] as const).map(([label, value]) => (
              <Press scaleTo={0.9} key={label} accessibilityRole="button" accessibilityState={{ selected: hot === value }} hitSlop={8} onPress={() => setHot(value)}>
                <Text style={[styles.mode, hot === value && styles.modeOn]}>{label}</Text>
              </Press>
            ))}
          </View>
          <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="검색" style={styles.tool} onPress={() => setSeeking(true)}>
            <Icon name="search" size={23} color={C.ink} />
          </Press>
          {filterButton}
        </View>
      )}
      {!firstRun && (hot || loaded) && (
        <CategoryTabs
          options={hot ? [ALL, ...CATEGORIES] : [ALL, FAVORITES, ...CATEGORIES]}
          selected={hot ? hotCategory : category}
          onSelect={hot ? setHotCategory : setCategory}
        />
      )}
      <FlatList
        testID="home-scroll"
        // 보이는 카드만 그린다. 다 올려 두면 내릴수록 사진이 쌓여 버벅인다.
        data={(hot || firstRun ? popular : all) as ((typeof popular)[number] | (typeof all)[number])[]}
        keyExtractor={item => item.videoId}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: space + FAB_SIZE }}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={e => (hot || firstRun) && !moreFailed && nearEnd(e) && more()}
        renderItem={({ item, index }) => {
          if (!hot && !firstRun) {
            const r = item as (typeof all)[number];
            return (
              <GridCell
                index={index}
                videoId={r.videoId}
                name={displayName(r)}
                channel={r.channel}
                channelImage={r.channelImage ?? everyone[r.videoId]?.channelImage}
                stat={cardStat(mine[r.videoId], everyone[r.videoId] ?? server.get(r.videoId))}
                ready={canMake(r, pantry)}
                onPress={() => open(r)}
                onLongPress={() => menu(r)}
              />
            );
          }
          const p = item as (typeof popular)[number];
          return (
            <GridCell
              index={index}
              videoId={p.videoId}
              name={p.title}
              label={`인기 요리 ${p.title}`}
              channel={p.channel}
              channelImage={p.channelImage}
              verified={p.verified}
              views={p.views}
              stat={cardStat(mine[p.videoId], p)}
              heart={{ on: saved.includes(p.videoId), onPress: () => heartPopular(db, p, reload) }}
              onPress={() => router.push(`/recipe/${p.videoId}`)}
              onLongPress={isAdmin ? () => popularAdminMenu(p, dropPopular) : undefined}
            />
          );
        }}
        ListHeaderComponent={
          <>
        {error === 'not_youtube' && (
          <Notice tone="warn" style={styles.noticeBox} onClose={() => router.setParams({ error: undefined })}>
            유튜브 링크가 아니에요
          </Notice>
        )}
        {pending.map(job => (
          <View key={job.videoId} style={styles.job}>
            <Press scaleTo={0.98} style={styles.jobHead} onPress={() => router.push(`/analyze/${job.videoId}`)}>
              <FadeImage testID="job-photo" style={styles.jobPhoto} source={{ uri: thumb(job.videoId) }} />
              <View style={styles.flex}>
                <Text style={styles.jobTitle}>{job.status === 'error' ? '레시피를 가져오지 못했어요' : '레시피 정리하는 중'}</Text>
                <Text style={styles.jobSub}>{job.status === 'error' ? shortErrorMessage(job.error) : '몇 분 걸릴 수 있어요'}</Text>
              </View>
            </Press>
            <View style={styles.jobBtns}>
              {job.status === 'error' && canRetry(job.error) && <Button title="다시 시도" style={styles.flex} onPress={() => startJob(db, job.videoId)} />}
              <Button title={job.status === 'error' ? '닫기' : '취소'} kind="sub" style={styles.flex} onPress={() => cancelJob(job.videoId)} />
            </View>
          </View>
        ))}
        {!!query.trim() && (
          <Button
            title={`유튜브에서 '${query.trim()}' 찾기`}
            icon={<YoutubeMark />}
            oneLine
            style={styles.youtube}
            onPress={() => router.push({ pathname: '/search', params: { q: query.trim() } })}
          />
        )}
        {firstRun && (
          <>
            <View style={styles.emptyHome}>
              <Image accessibilityIgnoresInvertColors source={EMPTY_ART.pot} style={styles.emptyMark} />
              <Text style={styles.emptyTitle}>아직 레시피가 없어요</Text>
              <Text style={styles.emptyNote}>{'유튜브 링크를 공유해 보세요.'}</Text>
              <Button title="레시피 추가하기" size="lg" style={styles.emptyButton} onPress={() => setAdding(true)} />
            </View>
            <Text style={styles.sectionTitle}>인기 요리</Text>
          </>
        )}
        {hot && received === undefined && (
          <View style={styles.grid}>
            <GridSkeleton />
          </View>
        )}
        {hot && received === null && <PopularFailed onRetry={retryPopular} />}
        {hot && !!received && (
          <>
            <View style={styles.sortRow}>
              <Text style={styles.total}>{`${total}개`}</Text>
              <Press accessibilityRole="button" accessibilityLabel={`정렬 ${hotSort}`} hitSlop={10} onPress={() => setSorting(true)}>
                <View style={styles.sortPick}>
                <Text style={styles.sort}>{hotSort}</Text>
                <Icon name="down" size={14} weight="bold" color={C.ink} />
              </View>
              </Press>
            </View>
          </>
        )}
          </>
        }
        ListFooterComponent={
          <>
        {hot && !!received && popular.length === 0 && <Text style={styles.empty}>{narrowed ? '찾는 인기 요리가 없어요.' : '아직 인기 요리가 없어요.'}</Text>}
        {(hot || firstRun) && <PopularMore hasMore={hasMore} failed={moreFailed} onRetry={more} />}
        {!hot && !loaded && (
          <View style={styles.grid}>
            <GridSkeleton count={6} />
          </View>
        )}
        {!hot && all.length === 0 && !firstRun && (
          <View style={styles.emptyBox}>
            <Image accessibilityIgnoresInvertColors source={favorites && recipes.length > 0 && !searching ? EMPTY_ART.heart : EMPTY_ART.pot} style={styles.emptyMark} />
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            {!!emptyLine && <Text style={styles.empty}>{keepWords(emptyLine)}</Text>}
          </View>
        )}
          </>
        }
      />
      {!firstRun && <AddFab onPress={() => setAdding(true)} />}
      <SortSheet visible={sorting} bottomInset={bottom} selected={hotSort} onSelect={setHotSort} onClose={() => setSorting(false)} />
      <AddSheet visible={adding} bottomInset={bottom} onClose={() => setAdding(false)} />
      <FilterSheet
        visible={sheet}
        bottomInset={bottom}
        onClose={() => setSheet(false)}
        filters={filters}
        cuisine={hot ? hotCuisine : picked}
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
        count={hot ? (received === undefined ? undefined : total) : filtered.length}
        hot={hot ? { filters: hotFilters, onFilters: patch => setHotFilters(f => ({ ...f, ...patch })) } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  // 검색을 열어도 아래가 밀리지 않게 제목 줄(head)과 높이, 필터 버튼 자리를 맞춘다.
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 20 },
  searchRowTool: { paddingRight: 12 },
  search: { flex: 1, height: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, borderRadius: R.md, backgroundColor: C.group },
  input: { flex: 1, paddingVertical: 0, fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  tool: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ink },
  badgeText: { fontSize: FS.micro, lineHeight: 14, fontFamily: F.b, color: C.onAcc },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 20, paddingRight: 12 },
  logo: { width: 46, height: 26, marginRight: 14, resizeMode: 'contain' },
  modes: { flex: 1, flexDirection: 'row', gap: 16 },
  mode: { fontSize: FS.title, fontFamily: F.b, color: '#b0b8c1' },
  modeOn: { color: C.ink },
  noticeBox: { marginHorizontal: S.page, marginTop: 12 },
  job: { gap: 12, marginHorizontal: S.page, marginTop: 12, marginBottom: 2, padding: 12, borderRadius: R.md, borderWidth: 1, borderColor: C.line },
  jobHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  jobPhoto: { width: 64, height: 36, borderRadius: 6, backgroundColor: C.band },
  jobBtns: { flexDirection: 'row', gap: 8 },
  jobTitle: { fontSize: FS.lead, fontFamily: F.sb, color: C.ink },
  jobSub: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  total: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  sortPick: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  sort: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  sectionTitle: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, fontSize: FS.large, fontFamily: F.b, color: C.ink },
  emptyHome: { alignItems: 'center', paddingTop: 24, paddingBottom: 16, paddingHorizontal: 20, gap: 6 },
  emptyMark: { width: 120, height: 120, marginBottom: 8 },
  emptyBox: { alignItems: 'center', paddingTop: 30 },
  emptyTitle: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.b, color: C.ink },
  emptyNote: { textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
  emptyButton: { marginTop: 10, paddingHorizontal: 28 },
  empty: { paddingTop: 6, paddingBottom: 24, paddingHorizontal: 20, textAlign: 'center', fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: C.sub },
  youtube: { marginHorizontal: S.page, marginTop: 12, marginBottom: 6 },
});

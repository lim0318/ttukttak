import { Stack, useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { heartPopular } from '../flow/popularHeart';
import { listRecipes } from '../db/recipes';
import { listStates } from '../db/meta';
import GridCell from '../components/GridCell';
import { GridSkeleton, PopularFailed } from '../components/PopularState';
import { nearEnd, usePopular } from '../components/usePopular';
import PopularMore from '../components/PopularMore';
import { useIsAdmin } from '../api/admin';
import { popularAdminMenu } from '../components/popularAdminMenu';
import { reviewStats } from '../db/reviews';
import { cardStat, type CardStat } from '../flow/cardStat';
import Icon from '../components/Icon';
import { SafeAreaView } from 'react-native-safe-area-context';
import { searchYoutube, type SearchItem } from '../api/search';
import Button from '../components/Button';
import YoutubeMark from '../components/YoutubeMark';
import VerifiedBadge from '../components/VerifiedBadge';
import { errorMessage } from '../flow/messages';
import { youtubeSearchUrl } from '../shared/youtube';
import { FadeImage, Press } from '../components/motion';
import { keepWords } from '../components/keepWords';
import { C, F, FS, R, S, thumb } from '../theme';

// 결과는 한꺼번에 그리면 버벅여서 이만큼씩 보인다.
const PAGE = 20;
// 하루에 새로 가져올 수 있는 수. 서버(config.newPerUserPerDay)와 같다.
const DAILY = 3;

// 유튜브에서 요리 영상을 찾는 화면. 서버에 이미 있는 영상은 "바로 열림", 아니면 "가져오기".
export default function Search() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const [text, setText] = useState(q ?? '');
  const [query, setQuery] = useState((q ?? '').trim());
  const { items: popular, hasMore, moreFailed, load: loadPopular, retry: retryPopular, more, remove: dropPopular } = usePopular();
  const isAdmin = useIsAdmin();
  const [mine, setMine] = useState<string[]>([]);
  const [stars, setStars] = useState<Record<string, CardStat>>({});
  const loadMine = () =>
    Promise.all([listRecipes(db), listStates(db)]).then(([rs, st]) => setMine(rs.filter(r => st[r.videoId]?.favorite).map(r => r.videoId)));
  useEffect(() => {
    loadPopular();
  }, []);
  // 레시피 화면에서 담거나 뺀 것이 돌아왔을 때 하트에 보여야 한다.
  useFocusEffect(
    useCallback(() => {
      loadMine();
      reviewStats(db).then(setStars);
    }, [db]),
  );
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  // 실패한 뒤 같은 검색어로 다시 찾을 때 올린다.
  const [tries, setTries] = useState(0);
  const [left, setLeft] = useState<number>();
  // 영상을 가져오고 돌아오면 남은 수와 "바로 열림"이 바뀌어 있다. 같은 검색어는 저장해 둔 결과라 검색 횟수를 쓰지 않는다.
  const asked = useRef('');
  useFocusEffect(
    useCallback(() => {
      const q = asked.current;
      if (!q) return;
      searchYoutube(q).then(r => {
        if (asked.current !== q || !('items' in r)) return;
        setItems(r.items);
        setLeft(r.left);
      });
    }, []),
  );

  useEffect(() => {
    let alive = true;
    asked.current = query;
    if (!query) return;
    setLeft(undefined);
    setItems(null);
    setCode(null);
    setShown(PAGE);
    searchYoutube(query).then(r => {
      if (!alive) return;
      if ('items' in r) {
        setItems(r.items);
        setLeft(r.left);
      } else setCode(r.code);
    });
    return () => {
      alive = false;
    };
  }, [query, tries]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: '유튜브에서 찾기', headerTitleAlign: 'center' }} />
      <View style={styles.searchBox}>
        <Icon name="search" size={19} color={C.ink} />
        <TextInput
          style={styles.input}
          placeholder="요리 이름"
          placeholderTextColor={C.sub}
          value={text}
          onChangeText={t => {
            setText(t);
            if (!t.trim()) setQuery('');
          }}
          returnKeyType="search"
          onSubmitEditing={() => {
            setQuery(text.trim());
            if (code) setTries(n => n + 1);
          }}
        />
      </View>
      {!!query && !!items?.length && left !== undefined && (
        <View accessible accessibilityLabel={`오늘 가져올 수 있는 영상 ${left}개`} style={styles.left}>
          <Text style={styles.leftText}>
            {left > 0 ? <>오늘 가져올 수 있는 영상 <Text style={styles.leftCount}>{`${left}개`}</Text></> : '오늘은 ‘바로 열림’ 영상만 볼 수 있어요'}
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: DAILY }, (_, i) => <View key={i} style={[styles.dot, i < left && styles.dotOn]} />)}
          </View>
        </View>
      )}
      <FlatList
        data={query ? [] : popular ?? []}
        keyExtractor={item => item.videoId}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={e => !query && !moreFailed && nearEnd(e) && more()}
        renderItem={({ item, index }) => (
          // 카드는 화면 끝까지 펴진다.
          <View style={styles.card}>
            <GridCell
              index={index}
              videoId={item.videoId}
              name={item.title}
              label={`인기 요리 ${item.title}`}
              channel={item.channel}
              verified={item.verified}
              views={item.views}
              stat={cardStat(stars[item.videoId], item)}
              heart={{ on: mine.includes(item.videoId), onPress: () => heartPopular(db, item, loadMine) }}
              onPress={() => router.push(`/recipe/${item.videoId}`)}
              onLongPress={isAdmin ? () => popularAdminMenu(item, dropPopular) : undefined}
            />
          </View>
        )}
        ListHeaderComponent={
          <>
            {!query && popular === null && <PopularFailed onRetry={retryPopular} />}
            {!query && popular === undefined && (
              <View style={styles.grid}>
                <GridSkeleton />
              </View>
            )}
          </>
        }
        ListFooterComponent={
          <>
        {!query && <PopularMore hasMore={hasMore} failed={moreFailed} onRetry={more} />}
        {!!query && !items && !code && <ActivityIndicator style={styles.wait} color={C.ink} />}
        {!!query && code && (
          <View style={styles.box}>
            <Text style={styles.boxTitle}>{code === 'search_limit' ? '오늘은 검색을 더 할 수 없어요' : '검색하지 못했어요'}</Text>
            <Text style={styles.boxText}>{keepWords(errorMessage(code))}</Text>
            {code !== 'search_limit' && <Button title="다시 찾기" style={styles.open} onPress={() => setTries(n => n + 1)} />}
            <Button
              kind={code === 'search_limit' ? undefined : 'sub'}
              title="유튜브 열기"
              icon={<YoutubeMark />}
              style={styles.open}
              onPress={() => Linking.openURL(youtubeSearchUrl(query))}
            />
            <Button title="돌아가기" kind="sub" onPress={() => router.back()} />
          </View>
        )}
        {!!query && items?.length === 0 && <Text style={styles.empty}>찾은 영상이 없어요.</Text>}
        {!!query && items?.slice(0, shown).map(item => (
          <Press scaleTo={0.98}
            key={item.videoId}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            style={styles.row}
            onPress={() => router.push(item.analyzed ? `/recipe/${item.videoId}` : `/analyze/${item.videoId}`)}
          >
            <FadeImage source={{ uri: thumb(item.videoId) }} style={styles.thumb} />
            <View style={styles.line}>
              <View style={styles.info}>
                <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.channel} numberOfLines={1}>{item.channel}</Text>
                {item.verified ? <VerifiedBadge /> : null}
              </View>
              <View style={[styles.chip, item.analyzed && styles.chipOn]}>
                <Text style={[styles.chipText, item.analyzed && styles.chipTextOn]}>{item.analyzed ? '바로 열림' : '가져오기'}</Text>
              </View>
            </View>
          </Press>
        ))}
        {!!query && !!items?.length && (items.length > shown ? (
          <Button title="더 보기" kind="sub" onPress={() => setShown(n => n + PAGE)} />
        ) : (
          <Button title="유튜브에서 더 찾기" kind="sub" icon={<YoutubeMark />} onPress={() => Linking.openURL(youtubeSearchUrl(query))} />
        ))}
          </>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, marginHorizontal: 20, marginTop: 8, marginBottom: 14, paddingHorizontal: 20, borderRadius: R.md, backgroundColor: C.group },
  input: { flex: 1, paddingVertical: 12, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  sub: { marginTop: 4, marginBottom: 8, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  wait: { marginTop: 40 },
  empty: { marginTop: 40, textAlign: 'center', fontSize: FS.body, fontFamily: F.r, color: C.sub },
  // 큰 카드는 제 여백이 있어서 화면 여백을 되돌린다.
  card: { marginHorizontal: -20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -20 },
  box: { marginTop: 12, marginHorizontal: -8, padding: 18, borderRadius: R.xl, backgroundColor: C.group },
  boxTitle: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  boxText: { marginTop: 6, fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.sub },
  open: { marginTop: 14, marginBottom: 6 },
  row: { marginBottom: 20 },
  thumb: { width: '100%', aspectRatio: 16 / 9, marginBottom: 10, borderRadius: R.lg, backgroundColor: C.band },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  info: { flex: 1 },
  title: { fontSize: FS.lead, lineHeight: 22, fontFamily: F.b, color: C.ink },
  channel: { marginTop: 2, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  // "바로 열림"은 꽉 찬 검정, "가져오기"는 빈 테두리. 테두리 두께가 같아야 크기가 같다.
  chip: { borderRadius: R.pill, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: C.grip, backgroundColor: C.bg },
  chipOn: { borderColor: C.ink, backgroundColor: C.ink },
  chipText: { fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  chipTextOn: { color: C.onAcc },
  left: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, marginBottom: 14 },
  leftText: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  leftCount: { fontFamily: F.b, color: C.ink },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line },
  dotOn: { backgroundColor: C.accent },
});

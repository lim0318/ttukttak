import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { heartPopular } from '../flow/popularHeart';
import { listRecipes } from '../db/recipes';
import { listStates } from '../db/meta';
import GridCell from '../components/GridCell';
import { GridSkeleton, PopularFailed } from '../components/PopularState';
import { usePopular } from '../components/usePopular';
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
import { keepWords } from '../components/keepWords';
import { C, F, FS, R, S, field } from '../theme';

// 유튜브에서 요리 영상을 찾는 화면. 서버에 이미 있는 영상은 "바로 열림", 아니면 "가져오기".
export default function Search() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const [text, setText] = useState(q ?? '');
  const [query, setQuery] = useState((q ?? '').trim());
  const { items: popular, load: loadPopular, retry: retryPopular } = usePopular();
  const [mine, setMine] = useState<string[]>([]);
  const [stars, setStars] = useState<Record<string, CardStat>>({});
  const loadMine = () =>
    Promise.all([listRecipes(db), listStates(db)]).then(([rs, st]) => setMine(rs.filter(r => st[r.videoId]?.favorite).map(r => r.videoId)));
  useEffect(() => {
    loadPopular();
    loadMine();
    reviewStats(db).then(setStars);
  }, []);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!query) return;
    setItems(null);
    setCode(null);
    searchYoutube(query).then(r => {
      if (!alive) return;
      if ('items' in r) setItems(r.items);
      else setCode(r.code);
    });
    return () => {
      alive = false;
    };
  }, [query]);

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
          onSubmitEditing={() => setQuery(text.trim())}
        />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!query && popular === null && <PopularFailed onRetry={retryPopular} />}
        {!query && popular !== null && (
          <View style={styles.grid}>
            {popular === undefined && <GridSkeleton />}
            {popular?.map((item, n) => (
              <GridCell
                key={item.videoId}
                index={n}
                videoId={item.videoId}
                name={item.title}
                label={`인기 요리 ${item.title}`}
                channel={item.channel}
                verified={item.verified}
                stat={cardStat(stars[item.videoId], item)}
                heart={{ on: mine.includes(item.videoId), onPress: () => heartPopular(db, item, loadMine) }}
                onPress={() => router.push(`/recipe/${item.videoId}`)}
              />
            ))}
          </View>
        )}
        {!!query && !items && !code && <ActivityIndicator style={styles.wait} color={C.ink} />}
        {!!query && code && (
          <View style={styles.box}>
            <Text style={styles.boxTitle}>{code === 'search_limit' ? '오늘은 검색을 더 할 수 없어요' : '검색하지 못했어요'}</Text>
            <Text style={styles.boxText}>{keepWords(errorMessage(code))}</Text>
            <Button
              title="유튜브 열기"
              icon={<YoutubeMark />}
              style={styles.open}
              onPress={() => Linking.openURL(youtubeSearchUrl(query))}
            />
            <Button title="돌아가기" kind="sub" onPress={() => router.back()} />
          </View>
        )}
        {!!query && items?.length === 0 && <Text style={styles.empty}>찾은 영상이 없어요.</Text>}
        {!!query && items?.map(item => (
          <Pressable
            key={item.videoId}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            style={styles.row}
            onPress={() => router.push(item.analyzed ? `/recipe/${item.videoId}` : `/analyze/${item.videoId}`)}
          >
            <Image source={{ uri: item.thumb }} style={styles.thumb} />
            <View style={styles.info}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.channel} numberOfLines={1}>{item.channel}</Text>
              {item.verified ? <VerifiedBadge /> : null}
              <View style={[styles.chip, item.analyzed && styles.chipOn]}>
                <Text style={[styles.chipText, item.analyzed && styles.chipTextOn]}>{item.analyzed ? '바로 열림' : '가져오기'}</Text>
              </View>
            </View>
          </Pressable>
        ))}
        {!!query && !!items?.length && <Text style={styles.note}>새로 가져오는 영상은 하루 3개까지예요. 바로 열림은 세지 않아요.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingHorizontal: S.page, paddingBottom: 32 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: S.page, marginTop: 8, paddingHorizontal: 14, ...field },
  input: { flex: 1, paddingVertical: 12, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  sub: { marginTop: 4, marginBottom: 8, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  wait: { marginTop: 40 },
  empty: { marginTop: 40, textAlign: 'center', fontSize: FS.body, fontFamily: F.r, color: C.sub },
  // 격자는 홈처럼 화면 끝까지 닿는다.
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -(S.page + 1), marginTop: 12 },
  box: { marginTop: 12, padding: 16, borderRadius: R.lg, borderWidth: 1, borderColor: C.line },
  boxTitle: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  boxText: { marginTop: 6, fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.sub },
  open: { marginTop: 14, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'center' },
  thumb: { width: 128, height: 72, borderRadius: 10, backgroundColor: C.band },
  info: { flex: 1 },
  title: { fontSize: FS.body, lineHeight: 20, fontFamily: F.b, color: C.ink },
  channel: { marginTop: 3, fontSize: FS.small, fontFamily: F.r, color: C.sub },
  chip: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: C.band },
  chipOn: { backgroundColor: C.acc },
  chipText: { fontSize: FS.small, fontFamily: F.b, color: C.sub },
  chipTextOn: { color: C.onAcc },
  note: { marginTop: 12, fontSize: FS.small, lineHeight: 18, fontFamily: F.r, color: C.sub },
});

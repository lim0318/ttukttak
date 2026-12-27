import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchPopular, type PopularItem } from '../api/community';
import Button from '../components/Button';
import Icon from '../components/Icon';
import KakaoMark from '../components/KakaoMark';
import { Press } from '../components/motion';
import { keepPopular } from '../flow/popularHeart';
import { C, F, FS, R, listThumb } from '../theme';

const MAX = 3;

const PAGES: { title: string; sub: string; art?: ImageSourcePropType; ratio?: number }[] = [
  { title: '유튜브에서 보다가\n바로 가져와요', sub: '공유를 누르고 뚝딱을 고르면 끝' },
  { title: '영상 보면서\n한 단계씩 따라 해요', sub: '그 장면만 반복해서 보여 줘요', art: require('../../assets/guide/cook.png'), ratio: 1080 / 1073 },
  { title: '냉장고에 있는 걸로\n골라 줘요', sub: '바로 만들 수 있는 요리를 알려 줘요', art: require('../../assets/guide/fridge.png'), ratio: 1080 / 1476 },
  { title: '언제 뭐 먹을지\n달력에 담아요', sub: '모자란 재료는 장보기로', art: require('../../assets/guide/calendar.png'), ratio: 1080 / 1075 },
  { title: '먼저 3개만\n골라 볼까요?', sub: '고른 요리가 내 레시피에 담겨요' },
];

// 1장은 유튜브의 공유 창을 그림으로 흉내 낸다.
function Share() {
  return (
    <View style={styles.share}>
      <View style={styles.video}>
        <View style={styles.play}><Icon name="play" size={22} weight="fill" color={C.onAcc} /></View>
      </View>
      <View style={styles.sheet}>
        <Text style={styles.sheetTitle}>공유</Text>
        <View style={styles.apps}>
          {[['카카오톡', '#fee500'], ['메시지', '#03c75a'], ['뚝딱', C.group], ['더보기', C.line]].map(([name, color]) => (
            <View key={name} style={styles.app}>
              <View style={[styles.appIcon, { backgroundColor: color }, name === '뚝딱' && styles.hit]}>
                {name === '카카오톡' ? <KakaoMark size={32} /> : null}
                {name === '메시지' ? <Icon name="chat" size={30} weight="fill" color={C.onAcc} /> : null}
                {name === '뚝딱' ? <Image accessibilityIgnoresInvertColors source={require('../../assets/logo-on-light.png')} style={styles.appLogo} /> : null}
                {name === '더보기' ? <Icon name="more" size={30} weight="bold" color={C.sub} /> : null}
              </View>
              <Text style={styles.appName}>{name}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

// 처음 로그인한 뒤 한 번 보는 안내. 설정의 "사용법 다시 보기"로도 온다. 마지막 장에서 인기 요리를 골라 담는다.
export default function Guide() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const pages = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const [popular, setPopular] = useState<PopularItem[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const last = page === PAGES.length - 1;

  const load = () => {
    setPopular(null);
    fetchPopular().then(r => setPopular(r?.items.slice(0, 6) ?? []));
  };
  useEffect(load, []);

  const go = (n: number) => {
    setPage(n);
    pages.current?.scrollTo({ x: n * width, animated: true });
  };
  const pick = (id: string) =>
    setPicked(now => (now.includes(id) ? now.filter(x => x !== id) : now.length < MAX ? [...now, id] : now));
  const start = async () => {
    setSaving(true);
    for (const id of picked) await keepPopular(db, id);
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Press accessibilityRole="button" accessibilityLabel="건너뛰기" hitSlop={10} style={styles.skip} onPress={() => router.back()}>
        <Text style={styles.skipText}>건너뛰기</Text>
      </Press>
      <ScrollView
        ref={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {PAGES.map((p, n) => (
          <View key={p.title} style={[styles.page, { width }]}>
            <Text style={styles.title}>{p.title}</Text>
            <Text style={styles.sub}>{p.sub}</Text>
            <View style={styles.mid}>
              {n === 0 ? <Share /> : null}
              {p.art ? (
                <View style={[styles.shot, { aspectRatio: p.ratio }]}>
                  <Image accessibilityIgnoresInvertColors source={p.art} style={styles.shotImage} />
                </View>
              ) : null}
              {n === PAGES.length - 1 ? (
                !popular?.length ? (
                  // 불러오는 동안은 비워 둔다. 못 불러왔을 때만 알린다.
                  popular && (
                    <View style={styles.failed}>
                      <Text style={styles.sub}>인기 요리를 불러오지 못했어요.</Text>
                      <Button size="sm" kind="sub" title="다시 시도" onPress={load} />
                    </View>
                  )
                ) : (
                  <View style={styles.grid}>
                    {popular.map(item => {
                      const on = picked.includes(item.videoId);
                      return (
                        <Press key={item.videoId} accessibilityRole="button" accessibilityLabel={item.title} accessibilityState={{ selected: on }} style={styles.cell} onPress={() => pick(item.videoId)}>
                          <View style={[styles.thumbBox, on && styles.thumbOn]}>
                            <Image accessibilityIgnoresInvertColors source={{ uri: listThumb(item.videoId) }} style={styles.thumb} />
                            {on ? (
                              <View style={styles.check}><Icon name="check" size={14} weight="bold" color={C.onAcc} /></View>
                            ) : null}
                          </View>
                          <Text style={styles.dish} numberOfLines={1}>{item.title}</Text>
                        </Press>
                      );
                    })}
                  </View>
                )
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PAGES.map((p, n) => <View key={p.title} style={[styles.dot, n === page && styles.dotOn]} />)}
      </View>
      <View style={styles.foot}>
        {last ? (
          <Button size="xl" disabled={saving} title={saving ? '담는 중…' : picked.length ? `${picked.length}개 담고 시작하기` : '시작하기'} onPress={start} />
        ) : (
          <Button size="xl" title="다음" onPress={() => go(page + 1)} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  skip: { alignSelf: 'flex-end', paddingHorizontal: 24, paddingVertical: 12 },
  skipText: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  page: { paddingHorizontal: 24 },
  title: { marginTop: 8, fontSize: 30, lineHeight: 38, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 8, fontSize: FS.lead, fontFamily: F.r, color: C.sub },
  mid: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 16 },
  shot: { maxHeight: '100%', maxWidth: '100%', width: '100%', borderRadius: 22, overflow: 'hidden', backgroundColor: C.bg, elevation: 6 },
  shotImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  share: { alignSelf: 'stretch', flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: C.group },
  video: { flex: 1, margin: 14, borderRadius: R.md, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  play: { width: 56, height: 40, borderRadius: 12, backgroundColor: '#ff0033', alignItems: 'center', justifyContent: 'center' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 10, paddingTop: 14, paddingBottom: 22 },
  sheetTitle: { marginLeft: 6, fontSize: FS.small, fontFamily: F.r, color: C.sub },
  apps: { marginTop: 12, flexDirection: 'row', justifyContent: 'space-around' },
  app: { alignItems: 'center', gap: 6 },
  appIcon: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  appLogo: { width: 44, height: 44, resizeMode: 'contain' },
  hit: { borderWidth: 3, borderColor: C.star },
  appName: { fontSize: FS.caption, fontFamily: F.r, color: C.ink },
  failed: { alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, alignSelf: 'stretch' },
  cell: { width: '31%', gap: 6 },
  thumbBox: { aspectRatio: 1, borderRadius: 18, overflow: 'hidden', borderWidth: 3, borderColor: 'transparent', backgroundColor: C.group },
  thumbOn: { borderColor: C.ink },
  // 쇼츠 썸네일은 가운데 좁은 부분만 영상이고 양옆이 어둡다. 그 부분이 칸을 채우게 키운다.
  thumb: { width: '100%', height: '100%', transform: [{ scale: 1.8 }] },
  check: { position: 'absolute', top: 5, right: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  dish: { textAlign: 'center', fontSize: FS.small, fontFamily: F.r, color: C.ink },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.line },
  dotOn: { width: 20, backgroundColor: C.ink },
  foot: { paddingHorizontal: 24, paddingBottom: 10 },
});

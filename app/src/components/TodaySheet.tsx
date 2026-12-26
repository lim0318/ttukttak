import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchPopular } from '../api/community';
import { listPlan } from '../db/plan';
import { listRecipes } from '../db/recipes';
import { listAllReviews } from '../db/reviews';
import { listPantry } from '../db/shopping';
import { pickToday, RECENT_MS } from '../flow/today';
import { toDay } from '../shared/week';
import { displayName } from '../shared/title';
import { C, F, FS, R, thumb } from '../theme';
import Button from './Button';
import { FadeImage } from './motion';
import Sheet from './Sheet';

type Card = { videoId: string; name: string; note: string; cook: boolean };

async function load(db: ReturnType<typeof useSQLiteContext>): Promise<Card[]> {
  const today = toDay(new Date());
  const [recipes, pantry, reviews, plan] = await Promise.all([listRecipes(db), listPantry(db), listAllReviews(db), listPlan(db, today)]);
  // 최근에 만들었거나(후기를 남긴 것) 오늘 식단에 이미 있는 것은 뺀다.
  const skip = new Set([
    ...reviews.filter(r => Date.now() - r.createdAt < RECENT_MS).map(r => r.videoId),
    ...plan.filter(p => p.day === today).map(p => p.recipe.videoId),
  ]);
  const picks = pickToday(recipes, pantry, skip);
  if (picks.length > 0) {
    return picks.map(({ recipe, missing }) => ({
      videoId: recipe.videoId,
      name: displayName(recipe),
      note: missing.length === 0 ? '가진 재료로 충분해요' : `${missing.join(', ')}만 사면 돼요`,
      cook: missing.length === 0,
    }));
  }
  const popular = await fetchPopular();
  return (popular?.items ?? [])
    .filter(i => !skip.has(i.videoId))
    .map(i => ({ videoId: i.videoId, name: i.title, note: '인기 요리에서 골랐어요', cook: false }));
}

/** 오늘 만들 요리를 하나씩 권하는 창. 열려 있는 동안만 그린다. */
export default function TodaySheet({ onClose }: { onClose: () => void }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [cards, setCards] = useState<Card[]>();
  const [at, setAt] = useState(0);

  useEffect(() => {
    load(db).then(list => {
      setCards(list);
      // 열 때마다 다른 것부터 보인다.
      setAt(Math.floor(Math.random() * list.length));
    });
  }, [db]);

  const card = cards?.[at % Math.max(1, cards.length)];
  const go = (path: `/cook/${string}` | `/recipe/${string}`) => {
    // 창을 먼저 닫고 움직인다. 열린 창은 새 화면을 가린다.
    onClose();
    router.push(path);
  };

  return (
    <Sheet visible onClose={onClose} bottomInset={bottom} title="오늘은 이거 어때요?">
      {!cards ? (
        <ActivityIndicator style={styles.wait} color={C.ink} />
      ) : !card ? (
        <Text style={styles.empty}>권할 요리를 찾지 못했어요. 레시피를 담아 보세요.</Text>
      ) : (
        <>
          <FadeImage style={styles.photo} source={{ uri: thumb(card.videoId) }} />
          <Text style={styles.name} numberOfLines={2}>{card.name}</Text>
          <Text style={styles.note}>{card.note}</Text>
          <View style={styles.buttons}>
            {cards.length > 1 && <Button kind="sub" title="다른 거" style={styles.flex} onPress={() => setAt(at + 1)} />}
            <Button kind="accent" title={card.cook ? '요리 시작' : '레시피 보기'} style={styles.flex} onPress={() => go(card.cook ? `/cook/${card.videoId}` : `/recipe/${card.videoId}`)} />
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wait: { marginVertical: 60 },
  empty: { marginVertical: 30, textAlign: 'center', fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
  photo: { width: '100%', aspectRatio: 16 / 9, marginTop: 4, borderRadius: R.lg, backgroundColor: C.band },
  name: { marginTop: 12, fontSize: FS.large, fontFamily: F.b, color: C.ink },
  note: { marginTop: 3, fontSize: FS.body - 1, fontFamily: F.r, color: C.sub },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 16 },
  flex: { flex: 1 },
});

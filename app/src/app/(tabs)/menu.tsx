import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { FadeImage } from '../../components/motion';
import PlanPickSheet from '../../components/PlanPickSheet';
import Segmented from '../../components/Segmented';
import { useTabSpace } from '../../components/TabBar';
import TopBar from '../../components/TopBar';
import { addPlan, listPlan, pruneBefore, removePlan, type PlanItem } from '../../db/plan';
import { listRecipes } from '../../db/recipes';
import { listPantry } from '../../db/shopping';
import { addPlanToShopping, planShoppingCount } from '../../flow/planShopping';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { dayLabel, fromDay, isPast, planDays, toDay, WEEKDAYS } from '../../shared/week';
import { C, F, FS, R, S, thumb } from '../../theme';

const WEEKS = ['이번 주', '다음 주'] as const;

export default function Menu() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const { bottom } = useSafeAreaInsets();
  const [today, setToday] = useState(() => new Date());
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [pantry, setPantry] = useState<string[]>([]);
  const [count, setCount] = useState(0);
  const [week, setWeek] = useState<string>(WEEKS[0]);
  const [adding, setAdding] = useState<string | null>(null);

  // 화면이 올 때와 앱이 다시 열릴 때마다 오늘을 새로 잡는다. 자정을 넘겨 켜 둬도 맞게 보인다.
  const reload = useCallback(async () => {
    const now = new Date();
    const days = planDays(now);
    await pruneBefore(db, days[0]);
    setToday(now);
    setPlan(await listPlan(db, days[0]));
    setCount(await planShoppingCount(db, now));
    listRecipes(db).then(setRecipes);
    listPantry(db).then(setPantry);
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') reload();
    });
    return () => sub.remove();
  }, [reload]);

  const days = planDays(today);
  const shown = week === WEEKS[0] ? days.slice(0, 7) : days.slice(7);
  const todayKey = toDay(today);
  const range = `${dayLabel(shown[0]).split(' ')[0]} – ${dayLabel(shown[6]).split(' ')[0]}`;
  const weekEmpty = !plan.some(p => shown.includes(p.day));

  // 같은 줄을 빠르게 두 번 눌러도 한 번만 넣는다.
  const picking = useRef(false);
  const pick = async (recipe: Recipe) => {
    const day = adding;
    if (!day || picking.current) return;
    picking.current = true;
    setAdding(null);
    try {
      await addPlan(db, [day], recipe.videoId);
      reload();
    } finally {
      picking.current = false;
    }
  };
  const remove = (item: PlanItem) => removePlan(db, item.id).then(reload);
  const toShopping = async () => {
    // 화면을 켜 둔 채 자정을 넘겼을 수 있어서 누른 때의 오늘로 담고, 화면도 새로 맞춘다.
    const n = await addPlanToShopping(db, new Date());
    reload();
    showSnack(`재료 ${n}개를 장보기에 담았어요`, { label: '장보기', onPress: () => router.navigate('/shopping') });
  };

  return (
    <View style={styles.screen}>
      <TopBar title="메뉴" />
      <Segmented options={WEEKS} selected={week} onSelect={setWeek} />
      <Text style={styles.range}>{range}</Text>
      <ScrollView contentContainerStyle={{ paddingBottom: space + 90 }}>
        {weekEmpty && week === WEEKS[1] && <Text style={styles.hint}>다음 주 메뉴를 짜 볼까요?</Text>}
        {shown.map(day => {
          const past = isPast(day, today);
          const date = fromDay(day);
          const items = plan.filter(p => p.day === day);
          return (
            <View key={day} style={[styles.day, past && styles.past]}>
              <View style={styles.date}>
                <View style={[styles.weekday, day === todayKey && styles.today]}>
                  <Text style={[styles.weekdayText, day === todayKey && styles.todayText]}>{WEEKDAYS[date.getDay()]}</Text>
                </View>
                <Text style={styles.dateNum}>{date.getDate()}</Text>
              </View>
              <View style={styles.dishes}>
                {items.map(item => {
                  const name = displayName(item.recipe);
                  return (
                    <View key={item.id} style={styles.dish}>
                      <Pressable accessibilityRole="button" accessibilityLabel={name} style={styles.dishMain} onPress={() => router.push(`/recipe/${item.recipe.videoId}`)}>
                        <FadeImage style={styles.photo} source={{ uri: thumb(item.recipe.videoId) }} />
                        <Text numberOfLines={1} style={styles.dishName}>{name}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${name} 빼기`} hitSlop={8} onPress={() => remove(item)}>
                        <Icon name="x" size={18} color={C.sub} />
                      </Pressable>
                    </View>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${dayLabel(day)} 요리 추가`}
                  accessibilityState={{ disabled: past }}
                  disabled={past}
                  style={styles.add}
                  onPress={() => setAdding(day)}
                >
                  <Icon name="plus" size={16} color={C.sub} />
                  <Text style={styles.addText}>요리 추가</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.footer, { bottom: bottom + 12 + 54 + 12 }]}>
        <Text style={styles.footNote}>오늘부터 다음 주 끝까지의 메뉴 기준</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="장보기에 담기"
          accessibilityState={{ disabled: count === 0 }}
          disabled={count === 0}
          style={[styles.cta, count === 0 && styles.ctaOff]}
          onPress={toShopping}
        >
          <Icon name="cart" size={20} color={count === 0 ? C.sub : C.onAcc} />
          <Text style={[styles.ctaText, count === 0 && styles.ctaTextOff]}>장보기에 담기</Text>
          {count > 0 && <Text style={styles.ctaCount}>{`재료 ${count}개`}</Text>}
        </Pressable>
      </View>
      <PlanPickSheet visible={!!adding} bottomInset={bottom} day={adding} recipes={recipes} pantry={pantry} onPick={pick} onClose={() => setAdding(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  range: { paddingHorizontal: S.page, paddingTop: 10, paddingBottom: 4, fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  hint: { paddingHorizontal: S.page, paddingVertical: 6, fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  day: { flexDirection: 'row', gap: 12, paddingHorizontal: S.page, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line },
  past: { opacity: 0.45 },
  date: { width: 34, alignItems: 'center' },
  weekday: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: C.acc },
  weekdayText: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  todayText: { color: C.onAcc },
  dateNum: { marginTop: 2, fontSize: FS.small, fontFamily: F.r, color: C.sub },
  dishes: { flex: 1 },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  dishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  photo: { width: 36, height: 36, borderRadius: R.sm, backgroundColor: C.band },
  dishName: { flex: 1, fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  addText: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  footer: { position: 'absolute', left: S.page, right: S.page },
  footNote: { marginBottom: 6, textAlign: 'center', fontSize: FS.small, fontFamily: F.r, color: C.sub },
  cta: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: R.md, backgroundColor: C.acc },
  ctaOff: { backgroundColor: C.line },
  ctaText: { fontSize: FS.lead, fontFamily: F.b, color: C.onAcc },
  ctaTextOff: { color: C.sub },
  ctaCount: { fontSize: FS.caption, fontFamily: F.r, color: 'rgba(255,255,255,0.75)' },
});

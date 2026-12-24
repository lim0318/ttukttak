import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { FadeImage, Press } from '../../components/motion';
import PlanPickSheet from '../../components/PlanPickSheet';
import Segmented from '../../components/Segmented';
import { useTabSpace } from '../../components/TabBar';
import { TAB_HEIGHT } from '../../flow/bottomSpace';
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
  // 제목 아래 한 줄: '12월 20일 – 26일 | 요리 3개'. 달이 바뀌는 주만 끝 날짜에도 달을 적는다.
  const first = fromDay(shown[0]);
  const last = fromDay(shown[6]);
  const lastMonth = last.getMonth() === first.getMonth() ? '' : `${last.getMonth() + 1}월 `;
  const range = `${first.getMonth() + 1}월 ${first.getDate()}일 – ${lastMonth}${last.getDate()}일`;
  const dishCount = plan.filter(p => shown.includes(p.day)).length;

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
  // 바로 빼되, 어느 요일의 무엇을 뺐는지 알리고 되돌릴 수 있게 한다.
  const remove = async (item: PlanItem) => {
    await removePlan(db, item.id);
    reload();
    const name = displayName(item.recipe);
    showSnack(`${WEEKDAYS[fromDay(item.day).getDay()]}요일 메뉴에서 뺐어요`, {
      label: '되돌리기',
      onPress: () => void addPlan(db, [item.day], item.recipe.videoId).then(reload),
    });
  };
  const toShopping = async () => {
    // 화면을 켜 둔 채 자정을 넘겼을 수 있어서 누른 때의 오늘로 담고, 화면도 새로 맞춘다.
    const n = await addPlanToShopping(db, new Date());
    reload();
    showSnack(`재료 ${n}개를 장보기에 담았어요`, { label: '장보기', onPress: () => router.navigate('/shopping') });
  };

  return (
    <View style={styles.screen}>
      <TopBar title="메뉴" sub={`${range} | 요리 ${dishCount}개`} />
      <Segmented options={WEEKS} selected={week} onSelect={setWeek} />
      <ScrollView contentContainerStyle={{ paddingBottom: space + 66 }}>
        <View style={styles.box}>
        {shown.map((day, n) => {
          const past = isPast(day, today);
          const date = fromDay(day);
          const items = plan.filter(p => p.day === day);
          return (
            <View key={day} style={[styles.day, n === 0 && styles.firstDay, past && styles.past]}>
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
                      <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={name} style={styles.dishMain} onPress={() => router.push(`/recipe/${item.recipe.videoId}`)}>
                        <FadeImage style={styles.photo} source={{ uri: thumb(item.recipe.videoId) }} />
                        <Text numberOfLines={1} style={styles.dishName}>{name}</Text>
                      </Press>
                      <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${name} 빼기`} hitSlop={8} onPress={() => remove(item)}>
                        <Icon name="x" size={18} color={C.sub} />
                      </Press>
                    </View>
                  );
                })}
                <Press scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`${dayLabel(day)} 요리 추가`}
                  accessibilityState={{ disabled: past }}
                  disabled={past}
                  style={styles.add}
                  onPress={() => setAdding(day)}
                >
                  {!past && <Icon name="plus" size={16} color={C.idle} />}
                  <Text style={styles.addText}>{past ? (items.length === 0 ? '비어 있어요' : '') : '요리 추가'}</Text>
                </Press>
              </View>
            </View>
          );
        })}
        </View>
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.footer, { bottom: bottom + TAB_HEIGHT + 12 }]}>
        <Press scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel="장보기에 담기"
          accessibilityState={{ disabled: count === 0 }}
          disabled={count === 0}
          style={[styles.cta, count === 0 && styles.ctaOff]}
          onPress={toShopping}
        >
          <Icon name="basket" size={20} color={count === 0 ? C.idle : C.ink} />
          <Text style={[styles.ctaText, count === 0 && styles.ctaTextOff]}>장보기에 담기</Text>
          <Text style={[styles.ctaCount, count === 0 && styles.ctaTextOff]}>{`재료 ${count}개`}</Text>
        </Press>
      </View>
      <PlanPickSheet visible={!!adding} bottomInset={bottom} day={adding} recipes={recipes} pantry={pantry} onPick={pick} onClose={() => setAdding(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.gray },
  box: { marginHorizontal: 12, marginBottom: 12, padding: 18, borderRadius: 20, backgroundColor: C.bg },
  day: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.band },
  // 첫 줄은 위의 탭 밑줄이 있어서 선을 또 긋지 않는다.
  firstDay: { borderTopWidth: 0, paddingTop: 0 },
  past: { opacity: 0.45 },
  date: { width: 34, alignItems: 'center' },
  weekday: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: C.acc },
  weekdayText: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  todayText: { color: C.onAcc },
  dateNum: { marginTop: 2, fontSize: FS.small, fontFamily: F.r, color: C.sub },
  dishes: { flex: 1 },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 3 },
  dishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  photo: { width: 64, height: 36, borderRadius: 8, backgroundColor: C.band },
  dishName: { flex: 1, fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  addText: { fontSize: FS.body, fontFamily: F.r, color: C.idle },
  footer: { position: 'absolute', left: S.page, right: S.page },
  cta: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: R.lg, backgroundColor: C.accent },
  ctaOff: { backgroundColor: C.line },
  ctaText: { fontSize: FS.lead + 1, fontFamily: F.b, color: C.ink },
  ctaTextOff: { color: C.idle },
  ctaCount: { fontSize: FS.caption, fontFamily: F.sb, color: C.ink },
});

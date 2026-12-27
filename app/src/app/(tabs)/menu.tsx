import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { fetchPopular } from '../../api/community';
import Calendar from '../../components/Calendar';
import MakeButton from '../../components/MakeButton';
import { showMenu, showSnack, type MenuItem } from '../../components/dialogs';
import { EMPTY_ART } from '../../components/emptyArt';
import Icon from '../../components/Icon';
import { FadeImage, Press } from '../../components/motion';
import PlanPickSheet from '../../components/PlanPickSheet';
import { starText } from '../../components/Reviews';
import { useTabSpace } from '../../components/TabBar';
import { hideCooked, listCooked, showCooked, type Cooked } from '../../db/cooked';
import { addPlan, listPlan, pruneBefore, removePlan, type PlanItem } from '../../db/plan';
import { listRecipes } from '../../db/recipes';
import { listPantry } from '../../db/shopping';
import { TAB_HEIGHT } from '../../flow/bottomSpace';
import { addPlanToShopping, planShopped, planShoppingCount } from '../../flow/planShopping';
import { RECENT_MS, rollDish } from '../../flow/today';
import { missingOf } from '../../shared/pantry';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { dayLabel, fromDay, planDays, toDay, WEEKDAYS } from '../../shared/week';
import { C, F, FS, R, listThumb, thumb } from '../../theme';

/** 고른 날의 요리 하나. 만든 것(done)이거나 만들 것(plan)이다. */
type Dish = { key: string; videoId: string; name: string; done?: Cooked; plan?: PlanItem };

const sundayOf = (day: string) => {
  const d = fromDay(day);
  return toDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()));
};
const byDay = (list: { day: string; videoId: string }[]) =>
  list.reduce<Record<string, string[]>>((all, c) => ({ ...all, [c.day]: [...(all[c.day] ?? []), c.videoId] }), {});

export default function Menu() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const insets = useSafeAreaInsets();
  const [today, setToday] = useState(() => new Date());
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [cooked, setCooked] = useState<Cooked[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [pantry, setPantry] = useState<string[]>([]);
  const [count, setCount] = useState(0);
  const [shopped, setShopped] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  // null 이면 오늘
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // 방금 뽑은 것. 그 요리를 크게 보이고 '다시 뽑기'를 준다.
  const [rolled, setRolled] = useState<{ day: string; videoId: string } | null>(null);

  // 화면이 올 때와 앱이 다시 열릴 때마다 오늘을 새로 잡는다. 자정을 넘겨 켜 둬도 맞게 보인다.
  const reload = useCallback(async () => {
    const now = new Date();
    const days = planDays(now);
    await pruneBefore(db, days[0]);
    setToday(now);
    setPlan(await listPlan(db, days[0]));
    setCooked(await listCooked(db));
    setCount(await planShoppingCount(db, now));
    setShopped(await planShopped(db, now));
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

  const todayKey = toDay(today);
  // 계획은 이번 주와 다음 주까지 짤 수 있다.
  const until = planDays(today)[13];
  const day = chosen ?? todayKey;
  const past = day < todayKey;
  const canPlan = !past && day <= until;
  // 지난 날의 계획은 안 보이고, 만든 날에 같은 요리의 계획이 있으면 완료 하나로만 보인다.
  const coming = plan.filter(p => p.day >= todayKey && !cooked.some(c => c.day === p.day && c.videoId === p.recipe.videoId));
  const dishes: Dish[] = [
    ...coming.filter(p => p.day === day).map(p => ({ key: `p${p.id}`, videoId: p.recipe.videoId, name: displayName(p.recipe), plan: p })),
    ...cooked.filter(c => c.day === day).map(c => ({ key: `c${c.videoId}`, videoId: c.videoId, name: c.name, done: c })),
  ];
  const isRolled = (d: Dish) => !!d.plan && rolled?.day === day && rolled.videoId === d.videoId;
  const main = dishes.find(isRolled) ?? dishes[0];
  const rest = dishes.filter(d => d !== main);
  const missingIn = (d: Dish) => {
    const recipe = d.plan?.recipe ?? recipes.find(r => r.videoId === d.videoId);
    return recipe ? missingOf(recipe, pantry)?.length : undefined;
  };
  const noteOf = (d: Dish) => {
    if (d.done) return d.done.review ? `${starText(d.done.review.stars).slice(0, 5)}${d.done.review.text ? ` · ${d.done.review.text}` : ''}` : '완료';
    const missing = missingIn(d);
    return missing === undefined ? '예정' : missing === 0 ? '재료가 다 있어요' : `재료 ${missing}개 부족`;
  };

  // 다음 쪽의 첫날. 계획할 수 있는 날을 넘어서면 못 넘어간다.
  const pageOf = (by: -1 | 1) => {
    const d = fromDay(day);
    return toDay(open ? new Date(d.getFullYear(), d.getMonth() + by, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * by));
  };
  const canNext = open ? pageOf(1) <= until : sundayOf(pageOf(1)) <= until;
  const page = (by: -1 | 1) => {
    const next = pageOf(by);
    // 오늘이 든 쪽으로 오면 오늘을 고른다.
    const same = open ? next.slice(0, 7) === todayKey.slice(0, 7) : sundayOf(next) === sundayOf(todayKey);
    setChosen(same ? null : next > until ? until : next);
  };

  // 같은 줄을 빠르게 두 번 눌러도 한 번만 넣는다.
  const picking = useRef(false);
  const pick = async (recipe: Recipe) => {
    const target = adding;
    if (!target || picking.current) return;
    picking.current = true;
    setAdding(null);
    try {
      // 만든 날의 계획은 '완료'에 가려 안 보이므로 넣지 않고 알려 준다.
      if (cooked.some(c => c.day === target && c.videoId === recipe.videoId)) return showSnack('그날 이미 만든 요리예요');
      await addPlan(db, [target], recipe.videoId);
      reload();
    } finally {
      picking.current = false;
    }
  };
  // 그 주에 아직 없는 것을 하나 뽑아 넣는다. 최근에 만든 것은 다른 것이 있으면 뺀다. again 은 방금 뽑은 것을 바꾼다.
  const roll = async (again?: PlanItem) => {
    if (picking.current) return;
    picking.current = true;
    try {
      // 화면을 연 직후에는 목록이 아직 안 왔을 수 있어서 비어 있으면 다시 읽는다.
      const mine = recipes.length > 0 ? recipes : await listRecipes(db);
      if (mine.length === 0) return await suggestPopular();
      const week = sundayOf(day);
      const planned = plan.filter(p => sundayOf(p.day) === week).map(p => p.recipe.videoId);
      const since = toDay(new Date(Date.now() - RECENT_MS));
      const recent = (await listCooked(db)).filter(c => c.day >= since).map(c => c.videoId);
      const recipe = rollDish(mine, pantry, new Set([...planned, ...recent])) ?? rollDish(mine, pantry, new Set(planned));
      if (!recipe) {
        showSnack('담은 요리를 모두 넣었어요');
        return;
      }
      if (again) await removePlan(db, again.id);
      await addPlan(db, [day], recipe.videoId);
      setRolled({ day, videoId: recipe.videoId });
      await reload();
    } finally {
      picking.current = false;
    }
  };
  // 담은 요리가 없으면 인기 요리 하나를 보여 준다. 캘린더에는 담은 뒤에 넣을 수 있다.
  const suggestPopular = async () => {
    const items = (await fetchPopular())?.items ?? [];
    const item = items[Math.floor(Math.random() * items.length)];
    if (item) router.push(`/recipe/${item.videoId}`);
    else showSnack('레시피를 먼저 담아 주세요');
  };
  // 바로 빼되, 어느 요일의 것을 뺐는지 알리고 되돌릴 수 있게 한다.
  const remove = async (item: PlanItem) => {
    await removePlan(db, item.id);
    reload();
    showSnack(`${WEEKDAYS[fromDay(item.day).getDay()]}요일에서 뺐어요`, {
      label: '되돌리기',
      onPress: () => void addPlan(db, [item.day], item.recipe.videoId).then(reload),
    });
  };
  const erase = async (c: Cooked) => {
    // 같은 날의 계획이 남아 있으면 지운 요리가 '예정'으로 다시 나타나므로 함께 뺀다.
    const planned = plan.filter(p => p.day === c.day && p.recipe.videoId === c.videoId);
    await hideCooked(db, c.day, c.videoId);
    for (const p of planned) await removePlan(db, p.id);
    reload();
    const undo = async () => {
      await showCooked(db, c.day, c.videoId);
      if (planned.length > 0) await addPlan(db, planned.map(p => p.day), c.videoId);
      reload();
    };
    showSnack('캘린더에서 지웠어요', { label: '되돌리기', onPress: () => void undo() });
  };
  const openRecipe = (d: Dish) => router.push(`/recipe/${d.videoId}`);
  const more = (d: Dish) => {
    const items: MenuItem[] = [];
    if (isRolled(d)) items.push({ label: '다시 뽑기', icon: 'repeat', onPress: () => void roll(d.plan) });
    items.push({ label: '레시피 보기', icon: 'next', onPress: () => openRecipe(d) });
    if (d.plan) items.push({ label: '빼기', icon: 'trash', danger: true, onPress: () => void remove(d.plan!) });
    else items.push({ label: '지우기', icon: 'trash', danger: true, onPress: () => void erase(d.done!) });
    showMenu({ title: d.name, photo: listThumb(d.videoId), items });
  };
  const toShopping = async () => {
    // 화면을 켜 둔 채 자정을 넘겼을 수 있어서 누른 때의 오늘로 담고, 화면도 새로 맞춘다.
    const n = await addPlanToShopping(db, new Date());
    reload();
    showSnack(`재료 ${n}개를 장보기에 담았어요`, { label: '보기', onPress: () => router.navigate('/shopping') });
  };

  const ctaOff = count === 0 || shopped;
  const ctaLabel = shopped ? '장보기에 담았어요' : `장보기에 재료 ${count}개 담기`;
  const when = `${day === todayKey ? '오늘 · ' : ''}${dayLabel(day)}`;
  const start = !!main?.plan && day === todayKey && missingIn(main) === 0;
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 14 }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: space + 66 }}>
        <Calendar
          today={todayKey}
          selected={day}
          open={open}
          done={byDay(cooked)}
          planned={byDay(coming.map(p => ({ day: p.day, videoId: p.recipe.videoId })))}
          onSelect={setChosen}
          onToggle={() => setOpen(!open)}
          onPage={page}
          canNext={canNext}
        />
        {main ? (
          <View style={[styles.hero, open && styles.heroSmall]}>
            <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={main.name} style={styles.fill} onPress={() => openRecipe(main)}>
              <FadeImage key={main.videoId} style={styles.fill} source={{ uri: thumb(main.videoId) }} />
              <Shade />
            </Press>
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${main.name} 더보기`} hitSlop={8} style={styles.dots} onPress={() => more(main)}>
              <Icon name="more" size={20} weight="bold" color={C.onAcc} />
            </Press>
            <View pointerEvents="box-none" style={styles.heroFoot}>
              <View pointerEvents="none" style={styles.flex}>
                <Text style={styles.heroDay}>{`${when}${main.done ? ' · 완료' : past ? '' : ' · 예정'}`}</Text>
                <Text numberOfLines={2} style={styles.heroName}>{main.name}</Text>
                {!(main.done && !main.done.review) && (
                  <View style={styles.chip}><Text numberOfLines={1} style={styles.chipText}>{noteOf(main)}</Text></View>
                )}
              </View>
              {start && (
                <MakeButton size="sm" light onPress={() => router.push(`/cook/${main.videoId}`)} />
              )}
            </View>
          </View>
        ) : (
          <View style={[styles.blank, open && styles.blankSmall]}>
            {!open && <Image accessibilityIgnoresInvertColors source={EMPTY_ART.pot} style={styles.art} />}
            <Text style={styles.blankTitle}>{past ? '이날은 요리가 없어요' : !canPlan ? '다음 주까지 계획할 수 있어요' : day === todayKey ? '오늘은 뭐 먹을까요?' : `${WEEKDAYS[fromDay(day).getDay()]}요일엔 뭐 먹을까요?`}</Text>
            {canPlan && (
              <View style={styles.pair}>
                <Press scaleTo={0.96} accessibilityRole="button" accessibilityLabel="뽑기" style={[styles.pill, styles.dark]} onPress={() => roll()}>
                  <Text style={[styles.pillText, styles.light]}>뽑기</Text>
                </Press>
                <Press scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${dayLabel(day)} 요리 추가`} style={[styles.pill, styles.line]} onPress={() => setAdding(day)}>
                  <Text style={styles.pillText}>직접 고르기</Text>
                </Press>
              </View>
            )}
          </View>
        )}
        {rest.map(d => (
          <View key={d.key} style={styles.dish}>
            <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={d.name} style={styles.dishMain} onPress={() => openRecipe(d)}>
              <FadeImage style={styles.photo} source={{ uri: listThumb(d.videoId) }} />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.dishName}>{d.name}</Text>
                <Text numberOfLines={1} style={styles.dishNote}>{noteOf(d)}</Text>
              </View>
            </Press>
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${d.name} 더보기`} hitSlop={10} onPress={() => more(d)}>
              <Icon name="more" size={20} weight="bold" color={C.grip} />
            </Press>
          </View>
        ))}
        {!!main && canPlan && (
          <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${dayLabel(day)} 요리 추가`} style={styles.add} onPress={() => setAdding(day)}>
            <Icon name="plus" size={15} color={C.idle} />
            <Text style={styles.addText}>요리 추가</Text>
          </Press>
        )}
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.footer, { bottom: insets.bottom + TAB_HEIGHT + 12 }]}>
        <Press
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          accessibilityState={{ disabled: ctaOff }}
          disabled={ctaOff}
          style={[styles.cta, ctaOff && styles.ctaOff]}
          onPress={toShopping}
        >
          <Icon name={shopped ? 'check' : 'basket'} size={19} color={ctaOff ? C.idle : C.onAcc} />
          <Text style={[styles.ctaText, ctaOff && styles.ctaTextOff]}>{ctaLabel}</Text>
        </Press>
      </View>
      <PlanPickSheet visible={!!adding} bottomInset={insets.bottom} day={adding} recipes={recipes} pantry={pantry} onPick={pick} onClose={() => setAdding(null)} />
    </View>
  );
}

/** 사진 아래쪽의 글이 읽히게 덮는 그늘 */
function Shade() {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.85" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  hero: { height: 270, marginTop: 6, marginHorizontal: 16, borderRadius: R.xl, overflow: 'hidden', backgroundColor: C.ink },
  heroSmall: { height: 160 },
  dots: { position: 'absolute', top: 14, right: 14, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: C.scrim },
  heroFoot: { position: 'absolute', left: 18, right: 16, bottom: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  heroDay: { fontSize: FS.small, fontFamily: F.sb, color: 'rgba(255,255,255,0.85)' },
  heroName: { marginTop: 3, fontSize: FS.head, letterSpacing: -0.5, fontFamily: F.b, color: C.onAcc },
  chip: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.22)' },
  chipText: { fontSize: FS.small, fontFamily: F.sb, color: C.onAcc },
  blank: { minHeight: 270, alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 6, marginHorizontal: 16, padding: 20, borderRadius: R.xl, backgroundColor: C.group },
  blankSmall: { minHeight: 150 },
  art: { width: 120, height: 120, resizeMode: 'contain' },
  blankTitle: { marginTop: 8, textAlign: 'center', fontSize: FS.large, fontFamily: F.b, color: C.ink },
  pair: { flexDirection: 'row', gap: 8, marginTop: 12 },
  pill: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, borderRadius: R.pill },
  dark: { backgroundColor: C.ink },
  line: { borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  pillText: { fontSize: FS.body - 1, fontFamily: F.b, color: C.ink },
  light: { color: C.onAcc },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 14, paddingHorizontal: 22 },
  dishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.band },
  dishName: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  dishNote: { marginTop: 2, fontSize: FS.small, fontFamily: F.r, color: C.sub },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingTop: 16, paddingBottom: 6 },
  addText: { fontSize: FS.caption, fontFamily: F.sb, color: C.idle },
  footer: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  cta: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22, borderRadius: R.pill, backgroundColor: C.ink, elevation: 4 },
  ctaOff: { backgroundColor: C.line, elevation: 0 },
  ctaText: { fontSize: FS.body, fontFamily: F.b, color: C.onAcc },
  ctaTextOff: { color: C.idle },
});

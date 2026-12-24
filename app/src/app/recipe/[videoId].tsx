import { Stack, useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import { channelLabel } from '../../shared/channel';
import IconButton from '../../components/IconButton';
import Chips from '../../components/Chips';
import Icon from '../../components/Icon';
import { confirmDelete } from '../../components/confirmDelete';
import { scaleAmount } from '../../shared/amount';
import { starText } from '../../components/Reviews';
import { useShop } from '../../components/useShop';
import { getState, setState, type RecipeState } from '../../db/meta';
import { deleteRecipe, getRecipe, saveRecipe } from '../../db/recipes';
import { averageStars, listReviews, scoreText, type Review } from '../../db/reviews';
import { listPantry, setPantry } from '../../db/shopping';
import { covers, has, isWater, substituteFor } from '../../shared/pantry';
import { eul } from '../../shared/josa';
import { clock } from '../../shared/time';
import { baseServings, scaleText, servingFactor } from '../../shared/amount';
import { CATEGORIES, categoryOf, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { NO_EMBED_NOTICE } from '../../shared/notice';
import { displayName } from '../../shared/title';
import { C, F, thumb, R, S, FS } from '../../theme';
import { FadeImage, Pop, Skeleton, Press } from '../../components/motion';
import VerifiedBadge from '../../components/VerifiedBadge';
import { showConfirm, showMenu, showSnack } from '../../components/dialogs';
import Notice from '../../components/Notice';
import { keepWords } from '../../components/keepWords';
import ChannelAvatar from '../../components/ChannelAvatar';
import { openAddToPlan } from '../../components/addToPlan';
import ReportSheet from '../../components/ReportSheet';
import { sendReport } from '../../api/search';
import { fetchPreview } from '../../api/analyze';
import { markSaved } from '../../api/community';
import type { Stats } from '../../api/call';
import { confirmRemove } from '../../components/confirmRemove';
import { rememberPreview } from '../../flow/previewCache';
import { STRIP_SPACE } from '../../flow/bottomSpace';
import { getTimers, subscribeTimers } from '../../flow/timers';
import { editableOf, isEdited, markEdited, revert } from '../../shared/edits';
import MultilineInput from '../../components/MultilineInput';
import { tick } from '../../flow/haptic';

// 불러오는 동안의 글자 자리. 화면의 제목, 채널, 재료 줄 길이를 흉내 낸다.
const BONES = ['60%', '35%', '80%', '100%', '100%', '100%'] as const;
const MULTIPLES = [0.5, 1, 1.5, 2, 3];
const MULTIPLE_LABELS: Record<number, string> = { 0.5: '½배', 1: '1배', 1.5: '1.5배', 2: '2배', 3: '3배' };

// 받침에 맞춰 로/으로를 붙인다(삼겹살로, 올리고당으로, 청주로).
const ro = (word: string): string => {
  const last = word.charCodeAt(word.length - 1) - 0xac00;
  const jong = last >= 0 && last <= 11171 ? last % 28 : 0;
  return `${word}${jong === 0 || jong === 8 ? '로' : '으로'}`;
};

export default function RecipeScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [state, setLocal] = useState<RecipeState>({ favorite: false, have: [] });
  // 고치기 전의 모습. 고치는 중이 아니면 null 이다. 저장을 누르기 전에는 폰에 아무것도 쓰지 않는다.
  const [draftFrom, setDraftFrom] = useState<Recipe | null>(null);
  const editing = !!draftFrom;
  const editingRef = useRef(false);
  useEffect(() => {
    editingRef.current = editing;
  }, [editing]);
  const [reporting, setReporting] = useState(false);
  // 내 폰에 없는 레시피는 서버에서 읽어 와 미리보기로 보여 준다.
  const [preview, setPreview] = useState(false);
  const [missing, setMissing] = useState(false);
  const [stats, setStats] = useState<Stats | undefined>();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('재료');
  const [pantry, setNames] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const shop = useShop(db);
  const timers = useSyncExternalStore(subscribeTimers, getTimers);

  const loadReviews = useCallback(() => {
    listReviews(db, videoId).then(setReviews);
  }, [db, videoId]);

  const load = useCallback(() => {
      setMissing(false);
      getRecipe(db, videoId).then(async stored => {
        if (stored) {
          setRecipe(stored);
          setPreview(false);
          loadReviews();
          setState(db, videoId, { viewedAt: Date.now() })
            .then(() => getState(db, videoId))
            .then(setLocal);
          fetchPreview(videoId).then(p => p && setStats(p.stats));
          return;
        }
        const p = await fetchPreview(videoId);
        if (!p) return setMissing(true);
        rememberPreview(p.recipe);
        setRecipe(p.recipe);
        setStats(p.stats);
        setPreview(true);
      });
  }, [db, videoId, loadReviews]);

  useFocusEffect(
    useCallback(() => {
      listPantry(db).then(setNames);
      // 고치는 중에 다른 화면에 다녀와도 쓰던 글을 저장된 것으로 덮지 않는다.
      if (!editingRef.current) load();
    }, [db, load]),
  );

  const stopEditing = (next: Recipe) => {
    setRecipe(next);
    setDraftFrom(null);
  };
  const cancelEdit = () => {
    if (!recipe || !draftFrom) return;
    if (JSON.stringify(editableOf(recipe)) === JSON.stringify(editableOf(draftFrom))) return stopEditing(draftFrom);
    showConfirm({
      title: '저장하지 않고 나갈까요?',
      message: '수정한 내용이 사라져요.',
      confirmLabel: '나가기',
      danger: true,
      onConfirm: () => stopEditing(draftFrom),
    });
  };
  // 고치는 중의 뒤로 가기는 ✕와 같다.
  usePreventRemove(editing, cancelEdit);

  if (!recipe)
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: '' }} />
        {missing ? (
          <View style={styles.missing}>
            <Text style={styles.missingText}>{'레시피를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.'}</Text>
            <Button title="다시 시도" kind="sub" onPress={load} />
          </View>
        ) : (
          <>
            <Skeleton style={styles.photo} />
            <View style={styles.bones}>
              {BONES.map((width, n) => (
                <Skeleton key={n} style={[styles.bone, { width }]} />
              ))}
            </View>
          </>
        )}
      </View>
    );

  const update = (patch: Partial<RecipeState>) => {
    setLocal(current => ({ ...current, ...patch }));
    // 담지 않은 미리보기는 폰에 아무것도 남기지 않는다.
    if (!preview) setState(db, videoId, patch);
  };

  // ♡: 미리보기에서는 내 폰에 담고, 담은 것을 다시 누르면 뺀다. 그 밖의 레시피는 관심 표시만 바꾼다.
  const pressHeart = async () => {
    tick();
    if (preview) {
      const mine: Recipe = { ...recipe, source: 'heart', createdAt: Date.now() };
      await saveRecipe(db, mine);
      await setState(db, videoId, { favorite: true });
      markSaved(videoId, true);
      setRecipe(mine);
      setLocal(s => ({ ...s, favorite: true }));
      setPreview(false);
      showSnack('내 레시피에 담았어요. 이제 고칠 수 있어요.');
      return;
    }
    if (recipe.source === 'heart' && state.favorite) {
      await confirmRemove(
        db,
        recipe,
        () => {
          const { source: _s, ...plain } = revert(recipe);
          markSaved(videoId, false);
          setRecipe(plain);
          setReviews([]);
          setLocal({ favorite: false, have: [] });
          setPreview(true);
        },
        () => {
          markSaved(videoId, true);
          setRecipe(recipe);
          setLocal(state);
          setPreview(false);
        },
      );
      return;
    }
    update({ favorite: !state.favorite });
  };

  const base = baseServings(recipe.servings);
  const factor = servingFactor(recipe.servings, state.servings);
  const people = state.servings ?? base ?? 1;
  const step = (delta: number) => update({ servings: Math.min(20, Math.max(1, people + delta)) });
  const nextMultiple = (delta: number) => {
    const at = MULTIPLES.indexOf(factor);
    update({ servings: MULTIPLES[Math.min(MULTIPLES.length - 1, Math.max(0, at + delta))] });
  };
  const change = (delta: number) => (base ? step(delta) : nextMultiple(delta));

  // 냉장고에 넣고 빼면 줄이 다른 묶음으로 옮겨 가므로 무엇이 바뀌었는지 알리고 되돌릴 수 있게 한다.
  const keep = (name: string, on: boolean) =>
    setPantry(db, name, on)
      .then(() => listPantry(db))
      .then(setNames);
  const toggleHave = async (name: string) => {
    tick();
    const on = !has(pantry, name);
    await keep(name, on);
    showSnack(`${eul(name)} 냉장고${on ? '에 넣었어요' : '에서 뺐어요'}`, { label: '되돌리기', onPress: () => void keep(name, !on) });
  };
  // 물은 늘 있는 것으로 친다.
  const rows = recipe.ingredients.map((ingredient, n) => ({ ingredient, n }));
  const toBuy = rows.filter(({ ingredient }) => !isWater(ingredient.name) && !covers(pantry, ingredient.name));
  const owned = rows.filter(r => !toBuy.includes(r));

  const setIngredient = (index: number, patch: Partial<Recipe['ingredients'][number]>) =>
    setRecipe({ ...recipe, ingredients: recipe.ingredients.map((i, n) => (n === index ? { ...i, ...patch } : i)) });

  const setStepText = (index: number, text: string) =>
    setRecipe({ ...recipe, steps: recipe.steps.map((s, n) => (n === index ? { ...s, text } : s)) });

  const saveEdit = async () => {
    const saved = markEdited(recipe, recipe.original ?? editableOf(draftFrom!));
    stopEditing(saved);
    await saveRecipe(db, saved);
  };

  const remove = () => void confirmDelete(db, recipe, () => deleteRecipe(db, videoId).then(() => router.back()));

  const undo = () =>
    showConfirm({
      title: '원본으로 되돌릴까요?',
      message: '수정 내용이 처음 상태로 돌아가요.',
      confirmLabel: '되돌리기',
      onConfirm: () => {
        const next = revert(recipe);
        setRecipe(next);
        saveRecipe(db, next);
      },
    });

  const setKind = (patch: Partial<Recipe>) => setRecipe({ ...recipe, ...patch });

  const row = ({ ingredient: i, n }: (typeof rows)[number]) => {
    const name = `${i.dish ? `[${i.dish}] ` : ''}${i.name}`;
    const amount = i.amount ? scaleAmount(i.amount, factor) : '분량 안 나옴';
    const water = isWater(i.name);
    const covered = water || covers(pantry, i.name);
    const instead = water || has(pantry, i.name) ? null : substituteFor(pantry, i.name);
    const inside = (
      <>
        <Pop on={covered}>
          <View style={styles.mark}>
            <Icon name={covered ? 'check' : 'plus'} size={18} weight="bold" color={covered ? C.sub : C.ink} />
          </View>
        </Pop>
        <View style={styles.flex}>
          <Text style={styles.name}>{name}</Text>
          {instead ? <Text style={styles.instead}>{`${ro(instead)} 대체 가능`}</Text> : null}
        </View>
        <Text style={styles.amount} numberOfLines={2}>{amount}</Text>
      </>
    );
    // 물은 체크하지 않는다.
    if (water) return <View key={n} style={styles.ingredient}>{inside}</View>;
    return (
      <Press
        key={n}
        accessibilityRole="checkbox"
        accessibilityLabel={name}
        accessibilityState={{ checked: has(pantry, i.name) }}
        style={styles.ingredient}
        onPress={() => toggleHave(i.name)}
      >
        {inside}
      </Press>
    );
  };

  const items = [
    ...(preview ? [] : [{ label: '메뉴에 넣기', icon: 'tray' as const, onPress: () => openAddToPlan(db, recipe) }]),
    ...(preview ? [] : [{ label: '내용 수정', icon: 'pencil' as const, onPress: () => setDraftFrom(recipe) }]),
    ...(!preview && isEdited(recipe) ? [{ label: '원본으로 되돌리기', icon: 'undo' as const, onPress: undo }] : []),
    { label: '틀린 곳 알리기', icon: 'flag' as const, onPress: () => setReporting(true) },
    ...(preview ? [] : [{ label: '삭제', icon: 'trash' as const, onPress: remove, danger: true }]),
  ];
  const more = () => showMenu({ title: displayName(recipe), subtitle: recipe.channel, photo: thumb(videoId), items });
  const showSteps = tab === '순서';
  const publicAvg = stats && stats.ratingCount > 0 ? stats.ratingSum / stats.ratingCount : 0;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={
          editing
            ? {
                title: '수정',
                headerBackVisible: false,
                headerLeft: () => (
                  <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="수정 취소" hitSlop={10} onPress={cancelEdit}>
                    <Icon name="x" size={24} color={C.ink} />
                  </Press>
                ),
                headerRight: () => (
                  <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="저장" hitSlop={10} onPress={saveEdit}>
                    <Text style={styles.headerSave}>저장</Text>
                  </Press>
                ),
              }
            : {
                title: '',
                headerBackVisible: true,
                headerLeft: undefined,
                headerRight: () => (
                  <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={more}>
                    <Icon name="more" size={28} weight="bold" color={C.ink} />
                  </Press>
                ),
              }
        }
      />
      <ScrollView contentContainerStyle={[styles.content, timers.length > 0 && { paddingBottom: 24 + STRIP_SPACE }]}>
        <FadeImage style={styles.photo} source={{ uri: thumb(videoId) }} />
        <View style={styles.head}>
          {editing ? (
            <TextInput
              style={styles.input}
              value={recipe.dishName ?? recipe.title}
              onChangeText={dishName => setRecipe({ ...recipe, dishName })}
            />
          ) : (
            <View>
              <Text style={styles.title}>
                {displayName(recipe)}
                {isEdited(recipe) ? <Text style={styles.edited}>{'  수정됨'}</Text> : null}
              </Text>
              <Text style={styles.sub}>{`${cuisineOf(recipe)} · ${categoryOf(recipe)}`}</Text>
            </View>
          )}
          <View style={styles.who}>
            <ChannelAvatar channel={channelLabel(recipe.channel)} image={recipe.channelImage} />
            <Text style={styles.channel} numberOfLines={1} ellipsizeMode="tail">
              {channelLabel(recipe.channel)}
            </Text>
            <Press scaleTo={0.9}
              accessibilityRole="link"
              accessibilityLabel="원본 영상 보기"
              hitSlop={8}
              style={styles.origin}
              onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)}
            >
              <Text style={styles.originText}>원본 영상</Text>
              <Icon name="next" size={13} color={C.icon} />
            </Press>
          </View>
          {preview && (
            <>
              <View style={styles.rate}>
                <Text style={styles.rateText}>
                  {publicAvg ? (
                    <>
                      <Text style={styles.stars}>{starText(Math.round(publicAvg)).slice(0, 5)}</Text>
                      {` ${publicAvg.toFixed(1)} (${stats!.ratingCount})`}
                    </>
                  ) : (
                    '아직 평가가 없어요'
                  )}
                </Text>
              </View>
              <Notice plain>관심을 누르면 내 레시피에 저장돼요</Notice>
            </>
          )}
          {!preview && !editing && (
            <Press
              accessibilityRole="button"
              accessibilityLabel="후기 보기"
              style={styles.rate}
              onPress={() => router.push(`/review/${videoId}`)}
            >
              {reviews.length > 0 ? (
                <Text style={styles.rateText}>
                  <Text style={styles.stars}>{starText(Math.round(averageStars(reviews))).slice(0, 5)}</Text>
                  {` ${scoreText(averageStars(reviews))} · 후기 ${reviews.length}개`}
                </Text>
              ) : (
                <>
                  <Text style={styles.rateText}><Text style={styles.stars}>★</Text>{' 아직 후기가 없어요'}</Text>
                  <Text style={styles.rateAction}>후기 남기기</Text>
                </>
              )}
              <View style={styles.rateEnd}>
                <Icon name="next" size={13} color={C.icon} />
              </View>
            </Press>
          )}
          {!preview && !editing && publicAvg > 0 && <Text style={styles.sub}>{`전체 평균 ${publicAvg.toFixed(1)} (${stats!.ratingCount})`}</Text>}
          {stats?.verified && !isEdited(recipe) ? <VerifiedBadge /> : null}
          {recipe.noEmbed && (
            <Notice tone="warn" plain>{`${NO_EMBED_NOTICE}\n단계마다 그 장면을 열 수 있어요.`}</Notice>
          )}
          {editing && (
            <>
              <Text style={styles.kindLabel}>나라</Text>
              <Chips wrap options={CUISINES} selected={cuisineOf(recipe)} onSelect={cuisine => setKind({ cuisine })} />
              <Text style={styles.kindLabel}>종류</Text>
              <Chips wrap options={CATEGORIES} selected={categoryOf(recipe)} onSelect={category => setKind({ category })} />
            </>
          )}
        </View>

        <View style={styles.thick} />
        <View style={styles.tabs}>
          {['재료', '순서'].map(name => {
            const on = (name === '순서') === showSteps;
            return (
              <Press
                key={name}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => setTab(name)}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{`${name} ${name === '순서' ? recipe.steps.length : recipe.ingredients.length}`}</Text>
              </Press>
            );
          })}
          <View style={styles.flex} />
          <View style={styles.serving}>
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="줄이기" hitSlop={6} style={styles.stepper} onPress={() => change(-1)}>
              <Icon name="minus" size={15} weight="bold" color={C.icon} />
            </Press>
            <Text style={styles.people}>{base ? `${people}인분` : MULTIPLE_LABELS[factor]}</Text>
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="늘리기" hitSlop={6} style={styles.stepper} onPress={() => change(1)}>
              <Icon name="plus" size={15} weight="bold" color={C.icon} />
            </Press>
          </View>
        </View>

        {!editing && (
          <View style={styles.status}>
            <Text style={styles.statusText}>{toBuy.length === 0 ? '재료가 다 있어요' : `재료 ${toBuy.length}개가 모자라요`}</Text>
            {toBuy.length > 0 && (
              <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="모자란 재료 장보기에 담기" hitSlop={10} style={styles.statusButton} onPress={() => shop(recipe, state)}>
                <Text style={styles.link}>장보기에 담기</Text>
              </Press>
            )}
          </View>
        )}

        <View style={styles.list}>
          {!showSteps &&
            (editing ? (
              recipe.ingredients.map((i, n) => (
                <View key={n} style={styles.ingredientEdit}>
                  <MultilineInput style={[styles.input, styles.nameInput]} value={i.name} onChangeText={name => setIngredient(n, { name })} />
                  <MultilineInput style={[styles.input, styles.flex]} value={i.amount ?? ''} onChangeText={amount => setIngredient(n, { amount })} />
                </View>
              ))
            ) : (
              <>
                {toBuy.length > 0 && <Text style={styles.group}>{`사야 해요 ${toBuy.length}`}</Text>}
                {toBuy.map(row)}
                {owned.length > 0 && <Text style={styles.group}>{`있어요 ${owned.length}`}</Text>}
                {owned.map(row)}
              </>
            ))}
          {showSteps && (
            <>
              {factor !== 1 && <Text style={[styles.note, styles.stepNote]}>설명 속 계량은 바꿨어요. 개수와 시간은 원래 그대로예요.</Text>}
              {recipe.steps.map((s, n) =>
                editing ? (
                  <MultilineInput key={n} style={[styles.input, styles.stepInput]} value={s.text} onChangeText={text => setStepText(n, text)} />
                ) : (
                  <View key={n} style={styles.stepRow}>
                    <View style={styles.num}>
                      <Text style={styles.numText}>{n + 1}</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.stepText}>{keepWords(scaleText(s.text, factor))}</Text>
                      {!editing && (
                        <Press scaleTo={0.9} accessibilityRole="link" accessibilityLabel={`${n + 1}단계 장면 보기`} hitSlop={6} onPress={() => Linking.openURL(`https://youtu.be/${videoId}?t=${Math.floor(s.startSec)}`)}>
                          <Text style={styles.time}>{`▶ ${clock(s.startSec)}`}</Text>
                        </Press>
                      )}
                    </View>
                  </View>
                ),
              )}
            </>
          )}
        </View>
        <Text style={[styles.note, styles.foot]}>영상을 보고 정리한 거라 틀린 곳이 있을 수 있어요.</Text>
      </ScrollView>
      {!editing && (
        <View style={styles.bar}>
          <View style={styles.square}>
            <IconButton burst icon="heart" label="관심" bare selected={state.favorite} filled={state.favorite} color={state.favorite ? C.heart : C.ink} onPress={pressHeart} />
          </View>
          <View style={styles.square}>
            <IconButton icon="basket" label="장보기에 담기" bare onPress={() => shop(recipe, state)} />
          </View>
          <Button
            kind="accent"
            size="xl"
            title="요리 시작"
            icon={<Icon name="play" size={16} weight="fill" color={C.ink} />}
            style={styles.flex}
            onPress={() => router.push(`/cook/${videoId}`)}
          />
        </View>
      )}
      <ReportSheet
        visible={reporting}
        bottomInset={insets.bottom}
        onClose={() => setReporting(false)}
        onSend={async reason => {
          const sent = await sendReport(videoId, reason);
          if (sent) showSnack('보냈어요. 확인해 볼게요.');
          return sent;
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingBottom: 24 },
  flex: { flex: 1 },
  photo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: C.band },
  head: { paddingHorizontal: 20, paddingTop: 14, gap: 8 },
  title: { fontSize: FS.head + 2, letterSpacing: -0.4, fontFamily: F.b, color: C.ink },
  sub: { fontSize: FS.body - 1, fontFamily: F.r, color: C.sub },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  channel: { flex: 1, fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  origin: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  originText: { fontSize: FS.body - 1, fontFamily: F.sb, color: C.icon },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 13, borderRadius: R.md, backgroundColor: C.soft },
  stars: { color: C.star },
  // 모자란 재료를 한 줄로 알려 주는 연한 주황 상자.
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginHorizontal: 20, paddingHorizontal: 12, paddingVertical: 10, borderRadius: R.md, backgroundColor: C.warm },
  statusText: { flex: 1, paddingVertical: 6, fontSize: FS.body - 1, fontFamily: F.sb, color: C.ink },
  link: { fontSize: FS.caption, fontFamily: F.sb, color: C.ink },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 22, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.line },
  tab: { paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: C.ink },
  tabText: { fontSize: FS.lead + 1, fontFamily: F.b, color: C.idle },
  tabTextOn: { color: C.ink },
  serving: { flexDirection: 'row', alignItems: 'center', padding: 2, borderRadius: R.sm, backgroundColor: C.soft },
  stepper: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  people: { minWidth: 48, textAlign: 'center', fontSize: FS.body - 1, fontFamily: F.b, color: C.ink },
  list: { marginHorizontal: 20, marginBottom: 10 },
  kindLabel: { marginTop: 6, fontSize: FS.caption, fontFamily: F.b, color: C.sub },
  group: { marginTop: 10, marginBottom: 2, fontSize: FS.caption, fontFamily: F.b, color: C.sub },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.band },
  mark: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  instead: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  amount: { maxWidth: '45%', textAlign: 'right', fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  stepNote: { paddingTop: 10, paddingBottom: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.band },
  stepInput: { marginTop: 8 },
  num: { width: 22 },
  numText: { fontSize: FS.large, lineHeight: 26, fontFamily: F.b, color: C.ink },
  stepText: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: C.ink },
  missing: { alignItems: 'center', gap: 16, paddingVertical: 48, paddingHorizontal: 20 },
  missingText: { textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
  bones: { gap: 12, paddingHorizontal: S.page, paddingTop: 16 },
  bone: { height: 14, borderRadius: 7 },
  edited: { fontSize: FS.caption, fontFamily: F.b, color: C.edited },
  ingredientEdit: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  nameInput: { width: 130 },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  foot: { paddingHorizontal: 20 },
  headerSave: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  input: { fontSize: FS.lead, fontFamily: F.r, color: C.ink, backgroundColor: C.soft, borderRadius: R.md, padding: 12 },
  rateText: { fontSize: FS.body - 1, fontFamily: F.r, color: C.sub },
  rateAction: { marginLeft: 'auto', fontSize: FS.body - 1, fontFamily: F.b, color: C.ink },
  rateEnd: { marginLeft: 'auto' },
  thick: { height: 10, marginTop: 14, backgroundColor: C.soft },
  statusButton: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: R.sm, backgroundColor: C.bg },
  time: { marginTop: 4, fontSize: FS.caption, fontFamily: F.b, color: '#b45309' },
  square: { width: 54, height: 54, borderRadius: R.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  // "요리 시작"은 스크롤해도 늘 아래에 있다.
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: S.page, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
});

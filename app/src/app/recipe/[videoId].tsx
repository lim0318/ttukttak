import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import { channelLabel } from '../../shared/channel';
import IconButton from '../../components/IconButton';
import Chips from '../../components/Chips';
import Icon from '../../components/Icon';
import Segmented from '../../components/Segmented';
import { confirmDelete } from '../../components/confirmDelete';
import { scaleAmount } from '../../shared/amount';
import { starText } from '../../components/Reviews';
import { useShop } from '../../components/useShop';
import { getState, setState, type RecipeState } from '../../db/meta';
import { deleteRecipe, getRecipe, saveRecipe } from '../../db/recipes';
import { averageStars, listReviews, scoreText, type Review } from '../../db/reviews';
import { listPantry, setPantry } from '../../db/shopping';
import { has, isWater, substituteFor } from '../../shared/pantry';
import { baseServings, scaleText, servingFactor } from '../../shared/amount';
import { CATEGORIES, categoryOf, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { NO_EMBED_NOTICE } from '../../shared/notice';
import { displayName } from '../../shared/title';
import { C, F, thumb, R, S, FS } from '../../theme';
import { FadeImage, Pop } from '../../components/motion';
import VerifiedBadge from '../../components/VerifiedBadge';
import ActionMenu from '../../components/ActionMenu';
import ReportSheet from '../../components/ReportSheet';
import { sendReport } from '../../api/search';
import { fetchPreview } from '../../api/analyze';
import { markSaved } from '../../api/community';
import type { Stats } from '../../api/call';
import { confirmRemove } from '../../components/confirmRemove';
import { rememberPreview } from '../../flow/previewCache';
import { editableOf, isEdited, markEdited, revert } from '../../shared/edits';
import type { Editable } from '../../shared/recipe';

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
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [menu, setMenu] = useState(false);
  // 내 폰에 없는 레시피는 서버에서 읽어 와 미리보기로 보여 준다.
  const [preview, setPreview] = useState(false);
  const [missing, setMissing] = useState(false);
  const [stats, setStats] = useState<Stats | undefined>();
  const [note, setNote] = useState('');
  const [before, setBefore] = useState<Editable | null>(null);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('재료');
  const [pantry, setNames] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const shop = useShop(db);

  const loadReviews = useCallback(() => {
    listReviews(db, videoId).then(setReviews);
  }, [db, videoId]);

  useFocusEffect(
    useCallback(() => {
      listPantry(db).then(setNames);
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
    }, [db, videoId, loadReviews]),
  );

  if (!recipe) return missing ? <Text style={styles.missing}>레시피를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</Text> : null;

  const update = (patch: Partial<RecipeState>) => {
    setLocal(current => ({ ...current, ...patch }));
    // 담지 않은 미리보기는 폰에 아무것도 남기지 않는다.
    if (!preview) setState(db, videoId, patch);
  };

  const flash = (text: string) => {
    setNote(text);
    setTimeout(() => setNote(''), 2500);
  };

  // ♡: 미리보기에서는 내 폰에 담고, 담은 것을 다시 누르면 뺀다. 그 밖의 레시피는 관심 표시만 바꾼다.
  const pressHeart = async () => {
    if (preview) {
      const mine: Recipe = { ...recipe, source: 'heart', createdAt: Date.now() };
      await saveRecipe(db, mine);
      await setState(db, videoId, { favorite: true });
      markSaved(videoId, true);
      setRecipe(mine);
      setLocal(s => ({ ...s, favorite: true }));
      setPreview(false);
      flash('내 레시피에 담았어요. 이제 고칠 수 있어요.');
      return;
    }
    if (recipe.source === 'heart' && state.favorite) {
      await confirmRemove(db, recipe, () => {
        const { source: _s, ...plain } = revert(recipe);
        markSaved(videoId, false);
        setRecipe(plain);
        setReviews([]);
        setLocal({ favorite: false, have: [] });
        setPreview(true);
      });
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

  const toggleHave = (name: string) =>
    setPantry(db, name, !has(pantry, name))
      .then(() => listPantry(db))
      .then(setNames);

  const setIngredient = (index: number, patch: Partial<Recipe['ingredients'][number]>) =>
    setRecipe({ ...recipe, ingredients: recipe.ingredients.map((i, n) => (n === index ? { ...i, ...patch } : i)) });

  const setStepText = (index: number, text: string) =>
    setRecipe({ ...recipe, steps: recipe.steps.map((s, n) => (n === index ? { ...s, text } : s)) });

  const toggleEdit = async () => {
    if (editing) {
      const saved = markEdited(recipe, recipe.original ?? before ?? editableOf(recipe));
      setRecipe(saved);
      await saveRecipe(db, saved);
    } else setBefore(editableOf(recipe));
    setEditing(!editing);
  };

  const remove = () =>
    confirmDelete(displayName(recipe), () => deleteRecipe(db, videoId).then(() => router.back()), isEdited(recipe));

  const undo = () =>
    Alert.alert('원본으로 되돌릴까요?', '고친 제목, 분류, 재료, 순서가 모두 처음 상태로 돌아가요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '되돌리기',
        onPress: () => {
          const next = revert(recipe);
          setRecipe(next);
          saveRecipe(db, next);
        },
      },
    ]);

  const setKind = (patch: Partial<Recipe>) => {
    const next = markEdited({ ...recipe, ...patch }, recipe.original ?? before ?? editableOf(recipe));
    setRecipe(next);
    saveRecipe(db, next);
  };

  const items = [
    ...(preview ? [] : [{ label: '내용 고치기', onPress: toggleEdit }]),
    ...(!preview && isEdited(recipe) ? [{ label: '원본으로 되돌리기', onPress: undo }] : []),
    { label: '이상해요', onPress: () => setReporting(true) },
    ...(preview ? [] : [{ label: '삭제', onPress: remove, danger: true }]),
  ];
  const more = () => setMenu(true);
  const showSteps = tab === '순서';
  const publicAvg = stats && stats.ratingCount > 0 ? stats.ratingSum / stats.ratingCount : 0;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={more}>
              <Icon name="more" size={28} weight="bold" color={C.ink} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <FadeImage style={styles.photo} source={{ uri: thumb(videoId) }} />
        <View style={styles.head}>
          {editing ? (
            <TextInput
              style={styles.input}
              value={recipe.dishName ?? recipe.title}
              onChangeText={dishName => setRecipe({ ...recipe, dishName })}
            />
          ) : (
            <View style={styles.titleRow}>
              <Text style={[styles.title, styles.flex]}>
                {displayName(recipe)}
                {isEdited(recipe) ? <Text style={styles.edited}>{'  수정됨'}</Text> : null}
              </Text>
              <Text style={styles.kind}>{`${cuisineOf(recipe)} · ${categoryOf(recipe)}`}</Text>
            </View>
          )}
          {stats?.verified && !isEdited(recipe) ? <VerifiedBadge /> : null}
          {recipe.dishName && recipe.dishName !== recipe.title ? <Text style={styles.sub} numberOfLines={1} ellipsizeMode="tail">{recipe.title}</Text> : null}
          <View style={styles.who}>
            <FadeImage style={styles.avatar} source={{ uri: thumb(videoId) }} />
            <View style={styles.flex}>
              <Text style={styles.channel} numberOfLines={1} ellipsizeMode="tail">
                {channelLabel(recipe.channel)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="원본 영상 보기"
              style={styles.origin}
              onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)}
            >
              <Text style={styles.originText}>원본 영상</Text>
              <Icon name="next" size={14} color={C.ink} />
            </Pressable>
          </View>
          {preview && (
            <>
              <Text style={styles.sub}>
                {publicAvg ? (
                  <>
                    <Text style={styles.stars}>{starText(Math.round(publicAvg)).slice(0, 5)}</Text>
                    {` ${publicAvg.toFixed(1)} (${stats!.ratingCount})`}
                  </>
                ) : (
                  '아직 평가가 없어요'
                )}
              </Text>
              <Text style={styles.previewBar}>♡를 누르면 내 레시피에 저장돼요</Text>
            </>
          )}
          {!preview && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="후기 보기"
            style={styles.rate}
            onPress={() => router.push(`/review/${videoId}`)}
          >
            {reviews.length > 0 ? (
              <Text style={styles.sub}>
                <Text style={styles.stars}>{starText(Math.round(averageStars(reviews)))}</Text>
                {` ${scoreText(averageStars(reviews))} · 후기 ${reviews.length}개`}
              </Text>
            ) : (
              <Text style={styles.sub}>후기 남기기</Text>
            )}
            <Icon name="next" size={18} color={C.sub} />
          </Pressable>
          )}
          {!preview && publicAvg > 0 && <Text style={styles.sub}>{`전체 평균 ${publicAvg.toFixed(1)} (${stats!.ratingCount})`}</Text>}
          {recipe.noEmbed && (
            <Text style={styles.blocked}>{NO_EMBED_NOTICE} 요리할 때 단계마다 유튜브에서 그 장면부터 열 수 있어요.</Text>
          )}
          {editing && (
            <>
              <Chips options={CUISINES} selected={cuisineOf(recipe)} onSelect={cuisine => setKind({ cuisine })} />
              <Chips options={CATEGORIES} selected={categoryOf(recipe)} onSelect={category => setKind({ category })} />
            </>
          )}
          <View style={styles.acts}>
            <Button title="요리 시작" icon={<Icon name="play" size={16} weight="fill" color={C.onAcc} />} style={styles.cook} onPress={() => router.push(`/cook/${videoId}`)} />
            <IconButton burst icon="heart" label="관심" outline={state.favorite ? C.heart : C.heartLine} selected={state.favorite} filled={state.favorite} color={C.heart} onPress={pressHeart} />
            <IconButton icon="bag" label="장보기에 담기" outline={C.line} onPress={() => shop(recipe, state)} />
          </View>
        </View>

        <Segmented options={['재료', '순서']} selected={showSteps ? '순서' : '재료'} onSelect={setTab} />
        <View style={styles.list}>
          <View style={styles.top}>
            {!showSteps && !editing ? <Text style={[styles.note, styles.flex]}>재료를 눌러 냉장고에 저장해요</Text> : <View style={styles.flex} />}
            <View style={styles.serving}>
              <Pressable accessibilityRole="button" accessibilityLabel="줄이기" hitSlop={6} style={styles.stepper} onPress={() => change(-1)}>
                <Icon name="minus" size={16} weight="bold" color="#52525b" />
              </Pressable>
              <Text style={styles.people}>{base ? `${people}인분` : MULTIPLE_LABELS[factor]}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="늘리기" hitSlop={6} style={styles.stepper} onPress={() => change(1)}>
                <Icon name="plus" size={16} weight="bold" color="#52525b" />
              </Pressable>
            </View>
          </View>
          {!showSteps && (
            <>
              {recipe.ingredients.map((i, n) => {
                if (editing) {
                  return (
                    <View key={n} style={styles.ingredientEdit}>
                      <TextInput style={[styles.input, styles.nameInput]} multiline value={i.name} onChangeText={name => setIngredient(n, { name })} />
                      <TextInput style={[styles.input, styles.flex]} multiline value={i.amount ?? ''} onChangeText={amount => setIngredient(n, { amount })} />
                    </View>
                  );
                }
                const name = `${i.dish ? `[${i.dish}] ` : ''}${i.name}`;
                const amount = i.amount ? scaleAmount(i.amount, factor) : '분량 안 나옴';
                // 물은 늘 있는 것이라 체크하지 않는다.
                if (isWater(i.name)) {
                  return (
                    <View key={n} style={styles.ingredient}>
                      <View style={[styles.mark, styles.markOn]}>
                        <Icon name="check" size={14} weight="bold" color={C.onAcc} />
                      </View>
                      <Text style={[styles.name, styles.flex]}>{name}</Text>
                      <Text style={styles.amount} numberOfLines={2}>{amount}</Text>
                    </View>
                  );
                }
                const have = has(pantry, i.name);
                const instead = have ? null : substituteFor(pantry, i.name);
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: have }}
                    style={styles.ingredient}
                    onPress={() => toggleHave(i.name)}
                  >
                    <Pop on={have}>
                      <View style={[styles.mark, have ? styles.markOn : styles.markOff]}>
                        <Icon name={have ? 'check' : 'x'} size={14} weight="bold" color={have ? C.onAcc : C.danger} />
                      </View>
                    </Pop>
                    <View style={styles.flex}>
                      <Text style={styles.name}>{name}</Text>
                      {instead ? <Text style={styles.instead}>{`${ro(instead)} 대체 가능`}</Text> : null}
                    </View>
                    <Text style={styles.amount} numberOfLines={2}>{amount}</Text>
                  </Pressable>
                );
              })}
            </>
          )}
          {showSteps && (
            <>
              {factor !== 1 && <Text style={styles.note}>설명 속 계량은 바꿨어요. 개수와 시간은 원래 그대로예요.</Text>}
              {recipe.steps.map((s, n) =>
                editing ? (
                  <TextInput key={n} style={styles.input} value={s.text} onChangeText={text => setStepText(n, text)} multiline />
                ) : (
                  <View key={n} style={styles.stepRow}>
                    <View style={styles.num}>
                      <Text style={styles.numText}>{n + 1}</Text>
                    </View>
                    <Text style={styles.stepText}>{scaleText(s.text, factor)}</Text>
                  </View>
                ),
              )}
            </>
          )}
        </View>
        <Text style={[styles.note, styles.foot]}>영상에서 자동으로 정리해서 틀릴 수 있어요.</Text>
        {editing && <Button title="저장" onPress={toggleEdit} style={styles.save} />}
      </ScrollView>
      {!!note && <Text style={styles.toast}>{note}</Text>}
      <ActionMenu visible={menu} title={displayName(recipe)} items={items} onClose={() => setMenu(false)} />
      <ReportSheet
        visible={reporting}
        bottomInset={insets.bottom}
        onClose={() => setReporting(false)}
        onSend={reason => sendReport(videoId, reason)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingBottom: 32 },
  flex: { flex: 1 },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.band },
  head: { marginHorizontal: S.page, marginTop: -24, marginBottom: 10, padding: 14, gap: 10, borderRadius: R.lg, backgroundColor: C.bg },
  title: { fontSize: FS.title, fontFamily: F.b, color: C.ink },
  sub: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.band },
  channel: { fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  origin: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 12, paddingRight: 8, height: 32, borderRadius: 16, backgroundColor: C.band },
  originText: { fontSize: FS.caption, fontFamily: F.sb, color: C.ink },
  rate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stars: { color: C.star },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cook: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  serving: { flexDirection: 'row', alignItems: 'center', gap: 0, padding: 2, borderRadius: R.pill, borderWidth: 2, borderColor: C.line, backgroundColor: C.bg },
  stepper: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  people: { minWidth: 56, textAlign: 'center', fontSize: FS.body, fontFamily: F.b, color: C.ink },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kind: { paddingVertical: 5, paddingHorizontal: 11, borderRadius: R.pill, overflow: 'hidden', backgroundColor: C.band, fontSize: FS.small, fontFamily: F.b, color: C.ink },
  name: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  amount: { maxWidth: '45%', textAlign: 'right', fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markOn: { backgroundColor: C.acc },
  markOff: { borderWidth: 2, borderColor: C.line },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.band },
  body: { flexShrink: 1, fontSize: FS.lead, lineHeight: 25, fontFamily: F.r, color: C.ink },
  list: { marginHorizontal: S.page, marginBottom: 10 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.band },
  num: { width: 22 },
  numText: { fontSize: FS.title, lineHeight: 25, fontFamily: F.b, color: C.ink },
  stepText: { flex: 1, fontSize: FS.lead, lineHeight: 25, fontFamily: F.r, color: C.ink },
  missing: { padding: 24, fontSize: FS.body, fontFamily: F.r, color: C.sub },
  previewBar: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: R.sm, overflow: 'hidden', backgroundColor: C.soft, fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  toast: { position: 'absolute', left: 18, right: 18, bottom: 36, padding: 14, borderRadius: R.md, overflow: 'hidden', backgroundColor: C.ink, fontSize: FS.body, fontFamily: F.r, color: C.onAcc },
  edited: { fontSize: FS.caption, fontFamily: F.b, color: '#9a6a00' },
  ingredientEdit: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  nameInput: { width: 130 },
  instead: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  blocked: { padding: 14, borderRadius: R.md, backgroundColor: C.soft, fontSize: FS.body, lineHeight: 22, fontFamily: F.r, color: C.ink },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  foot: { paddingHorizontal: 16 },
  save: { marginHorizontal: S.page, marginTop: 10 },
  input: { fontSize: FS.lead, fontFamily: F.r, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: R.sm, padding: 10 },
});

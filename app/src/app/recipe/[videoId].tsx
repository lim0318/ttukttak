import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import Chips from '../../components/Chips';
import { confirmDelete } from '../../components/confirmDelete';
import { amountLabel } from '../../components/format';
import { useShop } from '../../components/useShop';
import { getState, setState, type RecipeState } from '../../db/meta';
import { deleteRecipe, getRecipe, saveRecipe } from '../../db/recipes';
import { baseServings, scaleText, servingFactor } from '../../shared/amount';
import { CATEGORIES, categoryOf, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { NO_EMBED_NOTICE } from '../../shared/notice';
import { displayName } from '../../shared/title';
import { C, F, thumb } from '../../theme';

const MULTIPLES = [0.5, 1, 1.5, 2, 3];
const MULTIPLE_LABELS: Record<number, string> = { 0.5: '½배', 1: '1배', 1.5: '1.5배', 2: '2배', 3: '3배' };

export default function RecipeScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [state, setLocal] = useState<RecipeState>({ favorite: false, have: [] });
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('재료');
  const shop = useShop(db);

  useFocusEffect(
    useCallback(() => {
      getRecipe(db, videoId).then(setRecipe);
      setState(db, videoId, { viewedAt: Date.now() })
        .then(() => getState(db, videoId))
        .then(setLocal);
    }, [db, videoId]),
  );

  if (!recipe) return null;

  const update = (patch: Partial<RecipeState>) => {
    setLocal(current => ({ ...current, ...patch }));
    setState(db, videoId, patch);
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
    update({ have: state.have.includes(name) ? state.have.filter(n => n !== name) : [...state.have, name] });

  const setStepText = (index: number, text: string) =>
    setRecipe({ ...recipe, steps: recipe.steps.map((s, n) => (n === index ? { ...s, text } : s)) });

  const toggleEdit = async () => {
    if (editing) await saveRecipe(db, recipe);
    setEditing(!editing);
  };

  const remove = () =>
    confirmDelete(displayName(recipe), () => deleteRecipe(db, videoId).then(() => router.back()));

  const setKind = (patch: Partial<Recipe>) => {
    const next = { ...recipe, ...patch };
    setRecipe(next);
    saveRecipe(db, next);
  };

  const more = () =>
    Alert.alert(displayName(recipe), undefined, [
      { text: '글자 고치기', onPress: () => setEditing(true) },
      { text: '삭제', style: 'destructive', onPress: remove },
      { text: '닫기', style: 'cancel' },
    ]);
  const showSteps = tab === '순서' || editing;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={more}>
              <Feather name="more-horizontal" size={24} color={C.ink} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.who}>
          <Image style={styles.avatar} source={{ uri: thumb(videoId) }} />
          <View style={styles.flex}>
            {recipe.channel ? <Text style={styles.channel}>{recipe.channel}</Text> : null}
            <Text style={styles.sub}>{`${cuisineOf(recipe)}, ${categoryOf(recipe)}`}</Text>
          </View>
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)}>
            원본 영상 보기
          </Text>
        </View>
        <Image style={styles.photo} source={{ uri: thumb(videoId) }} />
        <View style={styles.acts}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="즐겨찾기"
            accessibilityState={{ selected: state.favorite }}
            hitSlop={10}
            onPress={() => update({ favorite: !state.favorite })}
          >
            <Ionicons name={state.favorite ? 'heart' : 'heart-outline'} size={28} color={state.favorite ? C.acc : C.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="장보기에 담기" hitSlop={10} onPress={() => shop(recipe, state)}>
            <Ionicons name="bag-outline" size={26} color={C.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.cook} onPress={() => router.push(`/cook/${videoId}`)}>
            <Feather name="play" size={14} color={C.onAcc} />
            <Text style={styles.cookText}>요리 시작</Text>
          </Pressable>
        </View>
        {editing ? (
          <TextInput
            style={styles.input}
            value={recipe.dishName ?? recipe.title}
            onChangeText={dishName => setRecipe({ ...recipe, dishName })}
          />
        ) : (
          <Text style={styles.title}>{displayName(recipe)}</Text>
        )}
        {recipe.dishName && recipe.dishName !== recipe.title ? <Text style={styles.sub}>{recipe.title}</Text> : null}
        {recipe.noEmbed && (
          <Text style={styles.blocked}>{NO_EMBED_NOTICE} 요리할 때 단계마다 유튜브에서 그 장면부터 열 수 있어요.</Text>
        )}
        {editing && (
          <>
            <Chips options={CUISINES} selected={cuisineOf(recipe)} onSelect={cuisine => setKind({ cuisine })} />
            <Chips options={CATEGORIES} selected={categoryOf(recipe)} onSelect={category => setKind({ category })} />
          </>
        )}

        <View style={styles.tabs}>
          {['재료', '순서'].map(name => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === name }}
              style={[styles.tab, tab === name && styles.tabOn]}
              onPress={() => setTab(name)}
            >
              <Text style={[styles.tabText, tab === name && styles.tabTextOn]}>{name}</Text>
            </Pressable>
          ))}
          <View style={styles.serving}>
            <Pressable accessibilityRole="button" accessibilityLabel="줄이기" style={styles.round} onPress={() => change(-1)}>
              <Feather name="minus" size={18} color={C.ink} />
            </Pressable>
            <Text style={styles.people}>{base ? `${people}인분` : MULTIPLE_LABELS[factor]}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="늘리기" style={styles.round} onPress={() => change(1)}>
              <Feather name="plus" size={18} color={C.ink} />
            </Pressable>
          </View>
        </View>
        {!showSteps && (
          <>
        <Text style={styles.note}>집에 있는 재료를 눌러 두면 장보기에서 빠져요.</Text>
        {recipe.ingredients.map((i, n) => {
          const have = state.have.includes(i.name);
          return (
            <Pressable
              key={n}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: have }}
              style={styles.ingredient}
              onPress={() => toggleHave(i.name)}
            >
              <Feather name={have ? 'check-circle' : 'circle'} size={20} color={have ? C.acc : C.sub} />
              <Text style={[styles.body, have && styles.owned]}>
                {i.dish ? `[${i.dish}] ` : ''}
                {amountLabel(i, factor)}
              </Text>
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
            <Text key={n} style={styles.body}>{`${n + 1}. ${scaleText(s.text, factor)}`}</Text>
          ),
        )}
          </>
        )}
        <Text style={[styles.note, styles.gap]}>영상에서 자동으로 정리해서 틀릴 수 있어요.</Text>
        {editing && <Button title="저장" onPress={toggleEdit} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 8 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.band },
  flex: { flex: 1 },
  channel: { fontSize: 15, fontFamily: F.sb, color: C.ink },
  photo: { marginHorizontal: -16, aspectRatio: 4 / 3, backgroundColor: C.band },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingVertical: 4 },
  cook: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, height: 44, borderRadius: 10, backgroundColor: C.acc },
  cookText: { fontSize: 16, fontFamily: F.b, color: C.onAcc },
  title: { fontSize: 20, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 13, fontFamily: F.r, color: C.sub },
  link: { fontSize: 13, fontFamily: F.r, color: C.ink, textDecorationLine: 'underline' },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  tab: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, backgroundColor: C.band },
  tabOn: { backgroundColor: C.ink },
  tabText: { fontSize: 14, fontFamily: F.sb, color: C.ink },
  tabTextOn: { color: C.bg },
  serving: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' },
  people: { minWidth: 46, textAlign: 'center', fontSize: 15, fontFamily: F.b, color: C.ink },
  gap: { marginTop: 18 },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  body: { flexShrink: 1, fontSize: 16, lineHeight: 25, fontFamily: F.r, color: C.ink },
  owned: { color: C.sub },
  blocked: { marginTop: 8, padding: 14, borderRadius: 12, backgroundColor: C.soft, fontSize: 14, lineHeight: 22, fontFamily: F.r, color: C.ink },
  note: { fontSize: 13, fontFamily: F.r, color: C.sub },
  input: { fontSize: 16, fontFamily: F.r, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10 },
});

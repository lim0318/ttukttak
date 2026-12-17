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
import { getState, setState, type RecipeState } from '../../db/meta';
import { deleteRecipe, getRecipe, saveRecipe } from '../../db/recipes';
import { addFromRecipe } from '../../db/shopping';
import { baseServings, scaleAmount, servingFactor } from '../../shared/amount';
import { CATEGORIES, categoryOf, CUISINES, cuisineOf } from '../../shared/category';
import type { Recipe } from '../../shared/recipe';
import { NO_EMBED_NOTICE } from '../../shared/notice';
import { displayName } from '../../shared/title';
import { C, F, thumb } from '../../theme';

const MULTIPLES = [0.5, 1, 2, 3];
const MULTIPLE_LABELS: Record<number, string> = { 0.5: '½배', 1: '1배', 2: '2배', 3: '3배' };

export default function RecipeScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [state, setLocal] = useState<RecipeState>({ favorite: false, have: [] });
  const [editing, setEditing] = useState(false);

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

  const addToShopping = async () => {
    const items = recipe.ingredients
      .filter(i => !state.have.includes(i.name))
      .map(i => ({ name: i.name, amount: scaleAmount(i.amount, factor) }));
    await addFromRecipe(db, videoId, displayName(recipe), items);
    Alert.alert('장보기에 담았어요', `재료 ${items.length}개`, [
      { text: '닫기', style: 'cancel' },
      { text: '장보기 보기', onPress: () => router.dismissTo('/shopping') },
    ]);
  };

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

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="즐겨찾기"
                accessibilityState={{ selected: state.favorite }}
                hitSlop={10}
                onPress={() => update({ favorite: !state.favorite })}
              >
                <Ionicons name={state.favorite ? 'heart' : 'heart-outline'} size={25} color={state.favorite ? C.acc : C.sub} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="삭제" hitSlop={10} onPress={remove}>
                <Feather name="trash-2" size={22} color={C.sub} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Image style={styles.photo} source={{ uri: thumb(videoId) }} />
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
        <Text style={styles.sub}>
          {recipe.channel ? `${recipe.channel}  ` : ''}
          <Text style={styles.link} onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)}>
            원본 영상 보기
          </Text>
        </Text>
        {recipe.noEmbed && (
          <Text style={styles.blocked}>{NO_EMBED_NOTICE} 요리할 때 단계마다 유튜브에서 그 장면부터 열 수 있어요.</Text>
        )}
        {editing && (
          <>
            <Chips options={CUISINES} selected={cuisineOf(recipe)} onSelect={cuisine => setKind({ cuisine })} />
            <Chips options={CATEGORIES} selected={categoryOf(recipe)} onSelect={category => setKind({ category })} />
          </>
        )}

        <View style={styles.head}>
          <Text style={styles.heading}>재료</Text>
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

        <Text style={[styles.heading, styles.gap]}>순서</Text>
        {factor !== 1 && <Text style={styles.note}>설명 속 분량은 원래 인분 기준이에요.</Text>}
        {recipe.steps.map((s, n) =>
          editing ? (
            <TextInput key={n} style={styles.input} value={s.text} onChangeText={text => setStepText(n, text)} multiline />
          ) : (
            <Text key={n} style={styles.body}>{`${n + 1}. ${s.text}`}</Text>
          ),
        )}
        <Text style={[styles.note, styles.gap]}>영상에서 자동으로 정리해서 틀릴 수 있어요.</Text>
        <Button title={editing ? '저장' : '글자 고치기'} kind="sub" onPress={toggleEdit} />
      </ScrollView>
      <View style={styles.footer}>
        <Button title="장보기에 담기" kind="sub" style={styles.half} onPress={addToShopping} />
        <Button title="요리 시작" style={styles.half} onPress={() => router.push(`/cook/${videoId}`)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  actions: { flexDirection: 'row', gap: 20 },
  content: { padding: 20, gap: 8 },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: C.soft },
  title: { marginTop: 8, fontSize: 24, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 14, fontFamily: F.r, color: C.sub },
  link: { color: C.ink, textDecorationLine: 'underline' },
  head: { marginTop: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 18, fontFamily: F.b, color: C.ink },
  gap: { marginTop: 18 },
  serving: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  people: { minWidth: 48, textAlign: 'center', fontSize: 16, fontFamily: F.b, color: C.ink },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  body: { flexShrink: 1, fontSize: 16, lineHeight: 25, fontFamily: F.r, color: C.ink },
  owned: { color: C.sub },
  blocked: { marginTop: 8, padding: 14, borderRadius: 12, backgroundColor: C.soft, fontSize: 14, lineHeight: 22, fontFamily: F.r, color: C.ink },
  note: { fontSize: 13, fontFamily: F.r, color: C.sub },
  input: { fontSize: 16, fontFamily: F.r, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10 },
  footer: { flexDirection: 'row', gap: 10, padding: 12 },
  half: { flex: 1, minHeight: 60 },
});

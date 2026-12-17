import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import Chips from '../../components/Chips';
import { confirmDelete } from '../../components/confirmDelete';
import { CATEGORIES, categoryOf } from '../../shared/category';
import { amountLabel } from '../../components/format';
import { deleteRecipe, getRecipe, saveRecipe } from '../../db/recipes';
import type { Recipe } from '../../shared/recipe';

export default function RecipeScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [editing, setEditing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getRecipe(db, videoId).then(setRecipe);
    }, [db, videoId]),
  );

  if (!recipe) return null;

  const setStepText = (index: number, text: string) =>
    setRecipe({ ...recipe, steps: recipe.steps.map((s, n) => (n === index ? { ...s, text } : s)) });

  const toggleEdit = async () => {
    if (editing) await saveRecipe(db, recipe);
    setEditing(!editing);
  };

  const remove = () => confirmDelete(recipe.title, () => deleteRecipe(db, videoId).then(() => router.back()));

  const setCategory = (category: string) => {
    const next = { ...recipe, category };
    setRecipe(next);
    saveRecipe(db, next);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={remove}>
              <Text style={styles.remove}>삭제</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {editing ? (
          <TextInput style={styles.input} value={recipe.title} onChangeText={title => setRecipe({ ...recipe, title })} multiline />
        ) : (
          <Text style={styles.title}>{recipe.title}</Text>
        )}
        <Text style={styles.sub}>{[recipe.channel, recipe.servings].filter(Boolean).join(' · ')}</Text>
        <Chips options={CATEGORIES} selected={categoryOf(recipe)} onSelect={setCategory} />
        <Button title="원본 영상 보기" kind="sub" onPress={() => Linking.openURL(`https://youtu.be/${videoId}`)} />
        <Text style={styles.heading}>재료</Text>
        {recipe.ingredients.map((i, n) => (
          <Text key={n} style={styles.body}>{i.dish ? `[${i.dish}] ` : ''}{amountLabel(i)}</Text>
        ))}
        <Text style={styles.heading}>순서</Text>
        {recipe.steps.map((s, n) =>
          editing ? (
            <TextInput key={n} style={styles.input} value={s.text} onChangeText={text => setStepText(n, text)} multiline />
          ) : (
            <Text key={n} style={styles.body}>{`${n + 1}. ${s.text}`}</Text>
          ),
        )}
        <View style={styles.row}>
          <Button title={editing ? '저장' : '글자 수정'} kind="sub" onPress={toggleEdit} />
        </View>
      </ScrollView>
      <Button title="요리 시작" style={styles.start} onPress={() => router.push(`/cook/${videoId}`)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 8 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { color: '#868e96' },
  heading: { fontSize: 19, fontWeight: '700', marginTop: 16 },
  body: { fontSize: 17, lineHeight: 26 },
  input: { fontSize: 17, borderWidth: 1, borderColor: '#ced4da', borderRadius: 8, padding: 8 },
  remove: { color: '#c92a2a', fontSize: 16 },
  row: { flexDirection: 'row', gap: 8, marginTop: 24 },
  start: { margin: 12, minHeight: 64 },
});

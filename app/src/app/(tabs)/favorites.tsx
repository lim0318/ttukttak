import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import RecipeCard from '../../components/RecipeCard';
import { recipeMenu } from '../../components/recipeMenu';
import TopBar from '../../components/TopBar';
import { useShop } from '../../components/useShop';
import { listStates, type RecipeState } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import type { Recipe } from '../../shared/recipe';
import { C, F } from '../../theme';

export default function Favorites() {
  const db = useSQLiteContext();
  const router = useRouter();
  const shop = useShop(db);
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [states, setStates] = useState<Record<string, RecipeState>>({});

  const reload = useCallback(() => {
    Promise.all([listRecipes(db), listStates(db)]).then(([all, next]) => {
      setStates(next);
      setRecipes(all.filter(r => next[r.videoId]?.favorite));
    });
  }, [db]);
  useFocusEffect(reload);

  return (
    <View style={styles.screen}>
      <TopBar title="즐겨찾기" />
      <ScrollView contentContainerStyle={styles.content}>
        {recipes?.length === 0 && (
          <Text style={styles.empty}>레시피 화면에서 하트를 누르면 여기에 모여요.</Text>
        )}
        <View style={styles.grid}>
          {recipes?.map(r => (
            <RecipeCard
              key={r.videoId}
              recipe={r}
              style={styles.cell}
              onPress={() => router.push(`/recipe/${r.videoId}`)}
              onLongPress={() => recipeMenu(db, r, true, reload)}
              onAdd={() => shop(r, states[r.videoId])}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingTop: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 24 },
  cell: { width: '48.5%' },
  empty: { paddingVertical: 40, textAlign: 'center', fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub },
});

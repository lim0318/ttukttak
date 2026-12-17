import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RecipeCard from '../../components/RecipeCard';
import { recipeMenu } from '../../components/recipeMenu';
import { listStates } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import type { Recipe } from '../../shared/recipe';
import { C, F } from '../../theme';

export default function Favorites() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  const reload = useCallback(() => {
    Promise.all([listRecipes(db), listStates(db)]).then(([all, states]) =>
      setRecipes(all.filter(r => states[r.videoId]?.favorite)),
    );
  }, [db]);
  useFocusEffect(reload);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>즐겨찾기</Text>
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
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingTop: 12 },
  title: { marginBottom: 14, fontSize: 26, fontFamily: F.b, color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  cell: { width: '48%' },
  empty: { paddingVertical: 40, textAlign: 'center', fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub },
});

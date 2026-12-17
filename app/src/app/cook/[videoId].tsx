import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import CookView from '../../components/CookView';
import { getRecipe, saveRecipe } from '../../db/recipes';
import type { Recipe } from '../../shared/recipe';

export default function Cook() {
  useKeepAwake();
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    getRecipe(db, videoId).then(setRecipe);
  }, [db, videoId]);

  if (!recipe) return null;

  const change = (next: Recipe) => {
    setRecipe(next);
    saveRecipe(db, next);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['bottom']}>
      <CookView recipe={recipe} onChange={change} />
    </SafeAreaView>
  );
}

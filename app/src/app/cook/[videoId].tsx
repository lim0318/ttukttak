import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import CookView from '../../components/CookView';
import { getSettings, getState, setSetting, type Settings } from '../../db/meta';
import { getRecipe, saveRecipe } from '../../db/recipes';
import { servingFactor } from '../../shared/amount';
import type { Recipe } from '../../shared/recipe';
import { C } from '../../theme';

export default function Cook() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [options, setOptions] = useState<(Settings & { servings?: number }) | null>(null);

  useEffect(() => {
    getRecipe(db, videoId).then(setRecipe);
    Promise.all([getSettings(db), getState(db, videoId)]).then(([settings, state]) =>
      setOptions({ ...settings, servings: state.servings }),
    );
  }, [db, videoId]);

  const keepAwake = options?.keepAwake;
  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync('cook');
    return () => void deactivateKeepAwake('cook');
  }, [keepAwake]);

  if (!recipe || !options) return null;

  const change = (next: Recipe) => {
    setRecipe(next);
    saveRecipe(db, next);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
      <CookView
        recipe={recipe}
        onChange={change}
        factor={servingFactor(recipe.servings, options.servings)}
        loop={options.autoLoop}
        fontScale={options.fontScale}
        rate={options.playbackRate}
        onRate={rate => {
          setOptions({ ...options, playbackRate: rate });
          setSetting(db, 'playbackRate', rate);
        }}
      />
    </SafeAreaView>
  );
}

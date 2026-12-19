import { useRouter } from 'expo-router';
import type { RecipeState } from '../db/meta';
import type { Db } from '../db/recipes';
import { addToShopping } from '../flow/addToShopping';
import type { Recipe } from '../shared/recipe';
import { showSnack } from './dialogs';

// 담고 나서 알려주고, 장보기로 갈 수 있게 한다.
export function useShop(db: Db) {
  const router = useRouter();
  return async (recipe: Recipe, state?: RecipeState) => {
    const count = await addToShopping(db, recipe, state);
    showSnack(`장보기에 담았어요 (재료 ${count}개)`, { label: '보기', onPress: () => router.dismissTo('/shopping') });
  };
}

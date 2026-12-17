import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import type { RecipeState } from '../db/meta';
import type { Db } from '../db/recipes';
import { addToShopping } from '../flow/addToShopping';
import type { Recipe } from '../shared/recipe';

// 담고 나서 알려주고, 장보기로 갈 수 있게 한다.
export function useShop(db: Db) {
  const router = useRouter();
  return async (recipe: Recipe, state?: RecipeState) => {
    const count = await addToShopping(db, recipe, state);
    Alert.alert('장보기에 담았어요', `재료 ${count}개`, [
      { text: '닫기', style: 'cancel' },
      { text: '장보기 보기', onPress: () => router.dismissTo('/shopping') },
    ]);
  };
}

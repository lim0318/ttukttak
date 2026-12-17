import { listRecipes, saveRecipe, type Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import samples from './samples.json';

// EXPO_PUBLIC_SAMPLES=1 로 빌드하면 빈 목록에 정확도 시험 결과를 넣는다.
export async function seedSamples(db: Db): Promise<void> {
  if (process.env.EXPO_PUBLIC_SAMPLES !== '1' || (await listRecipes(db)).length > 0) return;
  for (const recipe of samples as Recipe[]) await saveRecipe(db, recipe);
}

import { getRecipe, listRecipes, saveRecipe, type Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import samples from './samples.json';

// EXPO_PUBLIC_SAMPLES=1 로 빌드하면 빈 목록에 정확도 시험 결과를 넣는다.
export async function seedSamples(db: Db): Promise<void> {
  if (process.env.EXPO_PUBLIC_SAMPLES !== '1') return;
  const empty = (await listRecipes(db)).length === 0;
  for (const sample of samples as Recipe[]) {
    if (empty) {
      await saveRecipe(db, sample);
      continue;
    }
    // 예전에 넣은 예시에는 요리 이름과 나라가 없다. 빈 값만 채운다.
    const saved = await getRecipe(db, sample.videoId);
    if (saved && (!saved.dishName || !saved.cuisine)) {
      await saveRecipe(db, {
        ...saved,
        dishName: saved.dishName || sample.dishName,
        cuisine: saved.cuisine || sample.cuisine,
      });
    }
  }
}

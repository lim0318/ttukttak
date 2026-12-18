import type { RecipeState } from '../db/meta';
import type { Db } from '../db/recipes';
import { addFromRecipe, listPantry } from '../db/shopping';
import { scaleAmount, servingFactor } from '../shared/amount';
import { covers, isWater } from '../shared/pantry';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';

/** 고른 인분에 맞춰, 냉장고에 있는 것과 물은 빼고 담는다. 담은 재료 수를 돌려준다. */
export async function addToShopping(db: Db, recipe: Recipe, state?: RecipeState): Promise<number> {
  const factor = servingFactor(recipe.servings, state?.servings);
  const pantry = await listPantry(db);
  const items = recipe.ingredients
    .filter(i => !isWater(i.name) && !covers(pantry, i.name))
    .map(i => ({ name: i.name, amount: scaleAmount(i.amount, factor) }));
  await addFromRecipe(db, recipe.videoId, displayName(recipe), items);
  return items.length;
}

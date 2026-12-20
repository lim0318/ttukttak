import type { RecipeState } from '../db/meta';
import type { Db } from '../db/recipes';
import { addFromRecipe, listPantry } from '../db/shopping';
import { scaleAmount, servingFactor } from '../shared/amount';
import { covers, isWater } from '../shared/pantry';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';

/** 고른 인분에 맞춰(times 번 만들면 그만큼 곱해) 냉장고에 있는 것과 물은 뺀 재료 목록 */
export function shoppingItems(recipe: Recipe, state: RecipeState | undefined, pantry: string[], times = 1): { name: string; amount?: string }[] {
  const factor = servingFactor(recipe.servings, state?.servings) * times;
  return recipe.ingredients
    .filter(i => !isWater(i.name) && !covers(pantry, i.name))
    .map(i => ({ name: i.name, amount: scaleAmount(i.amount, factor) }));
}

/** 고른 인분에 맞춰, 냉장고에 있는 것과 물은 빼고 담는다. 담은 재료 수를 돌려준다. */
export async function addToShopping(db: Db, recipe: Recipe, state?: RecipeState): Promise<number> {
  const items = shoppingItems(recipe, state, await listPantry(db));
  await addFromRecipe(db, recipe.videoId, displayName(recipe), items);
  return items.length;
}

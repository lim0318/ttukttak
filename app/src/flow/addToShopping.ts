import type { RecipeState } from '../db/meta';
import type { Db } from '../db/recipes';
import { addFromRecipe } from '../db/shopping';
import { scaleAmount, servingFactor } from '../shared/amount';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';

/** 고른 인분에 맞춰, 집에 있다고 해 둔 것은 빼고 담는다. 담은 재료 수를 돌려준다. */
export async function addToShopping(db: Db, recipe: Recipe, state?: RecipeState): Promise<number> {
  const factor = servingFactor(recipe.servings, state?.servings);
  const items = recipe.ingredients
    .filter(i => !state?.have.includes(i.name))
    .map(i => ({ name: i.name, amount: scaleAmount(i.amount, factor) }));
  await addFromRecipe(db, recipe.videoId, displayName(recipe), items);
  return items.length;
}

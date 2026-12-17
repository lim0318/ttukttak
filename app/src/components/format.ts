import type { Ingredient, Recipe, Step } from '../shared/recipe';

export const amountLabel = (i: Ingredient) => (i.amount ? `${i.name} ${i.amount}` : `${i.name} (영상에 안 나옴)`);

export function stepIngredients(recipe: Recipe, step: Step): string[] {
  return step.ingredients.map(name => {
    const found = recipe.ingredients.find(i => i.name === name && i.dish === step.dish);
    return found ? amountLabel(found) : name;
  });
}

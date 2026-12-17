import { scaleAmount } from '../shared/amount';
import type { Ingredient, Recipe, Step } from '../shared/recipe';

export const amountLabel = (i: Ingredient, factor = 1) =>
  i.amount ? `${i.name} ${scaleAmount(i.amount, factor)}` : `${i.name} (분량 안 나옴)`;

export function stepIngredients(recipe: Recipe, step: Step, factor = 1): string[] {
  return step.ingredients.map(name => {
    const found = recipe.ingredients.find(i => i.name === name && i.dish === step.dish);
    return found ? amountLabel(found, factor) : name;
  });
}

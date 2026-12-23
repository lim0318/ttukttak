import { scaleAmount } from '../shared/amount';
import type { Ingredient } from '../shared/recipe';

export const amountLabel = (i: Ingredient, factor = 1) =>
  i.amount ? `${i.name} ${scaleAmount(i.amount, factor)}` : `${i.name} (분량 안 나옴)`;

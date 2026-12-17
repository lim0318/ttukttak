import { categoryOf, cuisineOf } from '../shared/category';
import type { Recipe } from '../shared/recipe';

export function homeList(recipes: Recipe[], query: string, category: string, cuisine = '전체') {
  const q = query.trim();
  const matches = (r: Recipe) =>
    !q || [r.dishName ?? '', r.title, ...r.ingredients.map(i => i.name)].some(text => text.includes(q));
  return recipes.filter(
    r =>
      matches(r) &&
      (category === '전체' || categoryOf(r) === category) &&
      (cuisine === '전체' || cuisineOf(r) === cuisine),
  );
}

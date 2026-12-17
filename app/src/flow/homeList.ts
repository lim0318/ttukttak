import type { RecipeState } from '../db/meta';
import { categoryOf, cuisineOf } from '../shared/category';
import type { Recipe } from '../shared/recipe';

export function homeSections(recipes: Recipe[], states: Record<string, RecipeState>, query: string, category: string, cuisine = '전체') {
  const q = query.trim();
  const matches = (r: Recipe) =>
    !q || [r.dishName ?? '', r.title, ...r.ingredients.map(i => i.name)].some(text => text.includes(q));
  const all = recipes.filter(
    r =>
      matches(r) &&
      (category === '전체' || categoryOf(r) === category) &&
      (cuisine === '전체' || cuisineOf(r) === cuisine),
  );
  if (q) return { recent: null, favorites: [], all };
  const viewedAt = (r: Recipe) => states[r.videoId]?.viewedAt ?? 0;
  const recent = recipes.filter(r => viewedAt(r) > 0).sort((a, b) => viewedAt(b) - viewedAt(a))[0] ?? null;
  return { recent, favorites: recipes.filter(r => states[r.videoId]?.favorite), all };
}

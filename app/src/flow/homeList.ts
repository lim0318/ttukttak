import { categoryOf, cuisineOf } from '../shared/category';
import type { Recipe } from '../shared/recipe';

const plain = (text: string) => text.normalize('NFC').replace(/\s/g, '');

export function homeList(recipes: Recipe[], query: string, category: string, cuisine = '전체') {
  const q = plain(query);
  // 찾을 때는 고른 종류나 나라에 가리지 않게 전체에서 찾는다.
  if (q) {
    return recipes.filter(r =>
      [r.dishName ?? '', r.title, ...r.ingredients.map(i => i.name)].some(text => plain(text).includes(q)),
    );
  }
  return recipes.filter(
    r =>
      (category === '전체' || categoryOf(r) === category) && (cuisine === '전체' || cuisineOf(r) === cuisine),
  );
}

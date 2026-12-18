import type { Editable, Recipe } from './recipe';

export const editableOf = (r: Editable): Editable => ({
  dishName: r.dishName,
  cuisine: r.cuisine,
  category: r.category,
  ingredients: r.ingredients,
  steps: r.steps,
});

const same = (a: Editable, b: Editable) => JSON.stringify(editableOf(a)) === JSON.stringify(editableOf(b));

export const isEdited = (r: Recipe) => !!r.original;

/** 고친 내용을 저장할 모양으로. 원본과 똑같아지면 "수정됨"이 없어진다. */
export function markEdited(next: Recipe, original: Editable): Recipe {
  const { original: _old, ...rest } = next;
  return same(rest, original) ? rest : { ...rest, original: editableOf(original) };
}

/** 원본으로 되돌린다. */
export function revert(r: Recipe): Recipe {
  if (!r.original) return r;
  const { original, ...rest } = r;
  return { ...rest, ...original };
}

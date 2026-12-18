import { editableOf, isEdited, markEdited, revert } from '../src/shared/edits';
import type { Recipe } from '../src/shared/recipe';

const base: Recipe = {
  videoId: 'abcdefghijk', title: 't', channel: 'c', createdAt: 1, durationSec: 60, dishName: '김치찌개',
  ingredients: [{ name: '두부', amount: '1모' }],
  steps: [{ text: '끓여요', ingredients: [], startSec: 0, endSec: 10 }],
};

test('처음 고치면 원본을 보관하고 수정됨이 된다', () => {
  const next = { ...base, dishName: '돼지 김치찌개' };
  const saved = markEdited(next, editableOf(base));
  expect(isEdited(saved)).toBe(true);
  expect(saved.original?.dishName).toBe('김치찌개');
});

test('다시 고쳐도 처음 원본이 남는다', () => {
  const once = markEdited({ ...base, dishName: 'A' }, editableOf(base));
  const twice = markEdited({ ...once, dishName: 'B' }, once.original!);
  expect(twice.original?.dishName).toBe('김치찌개');
});

test('원본과 같아지면 수정됨이 없어진다', () => {
  const once = markEdited({ ...base, ingredients: [{ name: '두부', amount: '2모' }] }, editableOf(base));
  const back = markEdited({ ...once, ingredients: base.ingredients }, once.original!);
  expect(isEdited(back)).toBe(false);
});

test('되돌리면 원본으로 돌아가고 수정됨이 없어진다', () => {
  const edited = markEdited({ ...base, dishName: 'X', steps: [{ ...base.steps[0], text: '볶아요' }] }, editableOf(base));
  const r = revert(edited);
  expect(r).toEqual(base);
  expect(revert(base)).toBe(base);
});

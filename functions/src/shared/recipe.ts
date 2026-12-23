export type Ingredient = { dish?: string; name: string; amount?: string };
export type Step = {
  dish?: string;
  text: string;
  details?: string[];
  ingredients: string[];
  startSec: number;
  endSec: number;
  tip?: string;
};
export type Analysis = {
  isCooking: boolean;
  durationSec: number;
  dishName?: string;
  servings?: string;
  category?: string;
  cuisine?: string;
  ingredients: Ingredient[];
  steps: Step[];
};
export type Recipe = Omit<Analysis, 'isCooking'> & {
  videoId: string;
  title: string;
  channel: string;
  /** 채널의 동그란 그림 주소. 못 받았거나 예전에 저장한 것에는 없다 */
  channelImage?: string;
  createdAt: number;
  /** 올린 사람이 퍼가기를 막은 영상. 앱 안에서 재생할 수 없다. */
  noEmbed?: boolean;
  /** 내가 고치기 전 내용. 있으면 "수정됨"이고, 되돌리면 이 내용으로 돌아간다. */
  original?: Editable;
  /** 인기 요리 미리보기에서 ♡로 담은 레시피. ♡를 끄면 내 목록에서도 빠진다. */
  source?: 'heart';
};

/** 내 폰에서 고칠 수 있는 칸 */
export type Editable = Pick<Recipe, 'dishName' | 'cuisine' | 'category' | 'ingredients' | 'steps'>;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';
const isOptional = (x: unknown) => x === undefined || typeof x === 'string';
const isSecond = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

const isIngredient = (x: unknown) => isObj(x) && isText(x.name) && isOptional(x.amount) && isOptional(x.dish);

const isStep = (x: unknown, durationSec: number) =>
  isObj(x) &&
  isText(x.text) &&
  Array.isArray(x.ingredients) &&
  x.ingredients.every(isText) &&
  isSecond(x.startSec) &&
  isSecond(x.endSec) &&
  x.startSec < x.endSec &&
  x.endSec <= durationSec &&
  isOptional(x.dish) &&
  isOptional(x.tip) &&
  (x.details === undefined || (Array.isArray(x.details) && x.details.every(isText)));

export function validateAnalysis(x: unknown): { ok: true; value: Analysis } | { ok: false; reason: string } {
  const fail = (reason: string) => ({ ok: false as const, reason });
  if (!isObj(x) || typeof x.isCooking !== 'boolean') return fail('not an analysis object');
  const { durationSec, ingredients, steps } = x;
  if (!isSecond(durationSec)) return fail('bad durationSec');
  if (!isOptional(x.servings)) return fail('bad servings');
  if (!isOptional(x.category)) return fail('bad category');
  if (!isOptional(x.cuisine)) return fail('bad cuisine');
  if (!isOptional(x.dishName)) return fail('bad dishName');
  if (!Array.isArray(ingredients) || !ingredients.every(isIngredient)) return fail('bad ingredients');
  if (!Array.isArray(steps)) return fail('bad steps');
  if (x.isCooking) {
    if (steps.length === 0) return fail('no steps');
    if (!steps.every(s => isStep(s, durationSec))) return fail('bad step');
  }
  return { ok: true, value: x as Analysis };
}

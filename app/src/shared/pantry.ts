import type { Recipe } from './recipe';
import { BROAD_MATCH, DICT, STRIP_MODIFIERS, SUBS } from './ingredientDict';

const WATER = ['물', '뜨거운물', '찬물', '끓는물', '면수', '얼음'];

/** 띄어쓰기만 없앤 이름 */
export const flat = (name: string): string => name.normalize('NFC').replace(/\s/g, '');

// 이름에 섞여 들어온 괄호와 분량(양파 반 개, 대파 1대, 마늘 2큰술)을 뗀다. 숫자말은 띄어쓰기로 이름과 갈라진 것만 뗀다(두부가 두로 잘리지 않게).
const UNIT = '(?:개|대|쪽|큰술|작은술|컵|kg|g|ml|l|모|줌|뿌리|단|봉지|장|알|마리|통|스푼|T|t)';
const QTY = new RegExp(`(?:\\s*\\d+(?:\\.\\d+)?(?:/\\d+)?\\s*${UNIT}?|\\s+(?:반|한|두|세|네)\\s*${UNIT}?)$`, 'i');
const bare = (name: string): string => name.replace(/\([^)]*\)/g, '').replace(QTY, '').trim() || name;

/** "냉동밥 또는 찬밥"처럼 고를 수 있는 이름을 하나씩 나눈다. */
export const alternatives = (name: string): string[] => {
  const parts = name.split(/\s*(?:또는|혹은)\s*/).map(p => p.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [name];
};

// 사전: 띄어쓰기를 뺀 이름·별칭 → 대표 이름
const CANON = new Map<string, string>();
const ALIASES = new Map<string, string[]>();
for (const e of DICT) {
  CANON.set(flat(e.name), e.name);
  ALIASES.set(e.name, e.aliases);
}
for (const e of DICT) for (const a of e.aliases) if (!CANON.has(flat(a))) CANON.set(flat(a), e.name);

// 서로 대신 쓸 수 있는 재료
const PEERS = new Map<string, Set<string>>();
for (const group of SUBS) {
  for (const a of group) {
    const set = PEERS.get(a) ?? new Set<string>();
    for (const b of group) if (b !== a) set.add(b);
    PEERS.set(a, set);
  }
}

/**
 * 같은 재료로 보는 대표 이름. 사전에서 이름과 별칭을 먼저 찾고, 없으면 손질 말(다진, 편썬 등)을 떼고 다시 찾는다.
 * 남는 글자가 한 글자면 떼지 않는다(간장, 편육이 깨지지 않게). 사전에 없으면 손질 말을 뗀 이름을 그대로 쓴다.
 */
export const key = (name: string): string => {
  let plain = flat(bare(name));
  for (let round = 0; round < 2; round++) {
    const hit = CANON.get(plain);
    if (hit) return hit;
    const mod = STRIP_MODIFIERS.find(m => plain.startsWith(m) && plain.length - m.length >= 2);
    if (!mod) break;
    plain = plain.slice(mod.length);
  }
  return CANON.get(plain) ?? plain;
};

export const isWater = (name: string): boolean => key(name) === '물' || WATER.includes(flat(name));

/** 냉장고에 이 재료가 정확히 있는지. "A 또는 B"는 둘 중 하나만 있어도 있는 것으로 본다. */
export const has = (pantry: string[], name: string): boolean =>
  alternatives(name).some(alt => pantry.some(p => alternatives(p).some(own => key(own) === key(alt))));

/** 정확히는 없지만 냉장고의 다른 재료로 대신할 수 있을 때, 그 재료의 이름. 포괄 이름(돼지고기)은 하위 재료(삼겹살)로, 대신 쓰는 묶음(맛술↔청주)은 서로 대신한다. */
export function substituteFor(pantry: string[], name: string): string | null {
  if (has(pantry, name)) return null;
  for (const alt of alternatives(name)) {
    const want = key(alt);
    const allowed = new Set([...(BROAD_MATCH[want] ?? []), ...(PEERS.get(want) ?? [])]);
    const found = pantry.map(key).find(p => allowed.has(p));
    if (found) return found;
  }
  return null;
}

/** 정확히 있거나 대신할 수 있는 재료가 냉장고에 있는지 */
export const covers = (pantry: string[], name: string): boolean => has(pantry, name) || substituteFor(pantry, name) !== null;

/** 물 종류를 뺀 모든 재료를 냉장고의 재료나 그 대신 쓸 재료로 채울 수 있는지 */
export function canMake(recipe: Recipe, pantry: string[]): boolean {
  const needed = recipe.ingredients.filter(i => !isWater(i.name));
  return needed.length > 0 && needed.every(i => covers(pantry, i.name));
}

/** 모자란 재료 이름(같은 재료는 한 번). 물 종류는 세지 않고, 세어 볼 재료가 없는 레시피는 null 이다. */
export function missingOf(recipe: Recipe, pantry: string[]): string[] | null {
  const needed = recipe.ingredients.filter(i => !isWater(i.name));
  if (needed.length === 0) return null;
  return [...new Map(needed.filter(i => !covers(pantry, i.name)).map(i => [key(i.name), i.name.trim()])).values()];
}

/** 재료가 딱 하나만 모자라서 못 만드는 레시피와 그 재료. */
export function missingOne(recipes: Recipe[], pantry: string[]): { recipe: Recipe; missing: string }[] {
  return recipes.flatMap(recipe => {
    const lacking = missingOf(recipe, pantry);
    return lacking?.length === 1 ? [{ recipe, missing: lacking[0] }] : [];
  });
}

/** alias: 이름이 아니라 별칭으로 걸렸을 때 그 별칭 */
export type Found = { name: string; dishes: string[]; alias?: string };

/** 저장한 레시피에 나온 재료. 많이 쓰인 순이고, 물 종류와 냉장고로 채울 수 있는 것은 뺀다. */
export function recipeIngredients(recipes: Recipe[], pantry: string[]): Found[] {
  const found = new Map<string, Found>();
  for (const r of recipes) {
    const dish = r.dishName?.trim() || r.title;
    for (const i of r.ingredients) {
      if (isWater(i.name) || covers(pantry, i.name)) continue;
      const item = found.get(key(i.name)) ?? { name: i.name.trim(), dishes: [] };
      if (!item.dishes.includes(dish)) item.dishes.push(dish);
      found.set(key(i.name), item);
    }
  }
  return [...found.values()].sort((a, b) => b.dishes.length - a.dishes.length);
}

const MAX_FOUND = 30;

/** 이름에 글자가 들어 있거나 별칭이 그 글자로 시작하는 재료. 별칭 가운데까지 보면 "후추"에 유자후추(유즈코쇼)가 딸려 나온다. 한 글자는 이름도 앞에서 시작할 때만 친다. 레시피에 나온 것을 먼저, 그 밖의 이름은 요리 없이 뒤에 둔다. */
export function findIngredients(fromRecipes: Found[], others: string[], query: string): Found[] {
  const q = flat(query);
  if (!q) return [];
  const hit = (text: string): boolean => (q.length === 1 ? flat(text).startsWith(q) : flat(text).includes(q));
  // 친 말이 그대로 재료 이름이면 별칭은 보지 않는다. "감자"에 뇨끼(감자뇨끼)가 딸려 나온다.
  const named = DICT.some(e => flat(e.name) === q);
  const all = [...fromRecipes, ...others.filter(o => !fromRecipes.some(f => flat(f.name) === flat(o))).map(name => ({ name, dishes: [] }))];
  const found = all.flatMap((i): Found[] => {
    if (hit(i.name)) return [i];
    const alias = named ? undefined : (ALIASES.get(key(i.name)) ?? []).find(a => flat(a).startsWith(q));
    return alias ? [{ ...i, alias }] : [];
  });
  // 글자로 시작하는 이름이 앞에 오게 한다(순서는 그대로 유지).
  return [...found.filter(i => flat(i.name).startsWith(q)), ...found.filter(i => !flat(i.name).startsWith(q))].slice(0, MAX_FOUND);
}

export const BASICS = ['소금', '설탕', '간장', '고추장', '된장', '고춧가루', '식용유', '참기름', '식초', '후추', '마늘'];
export const COMMON = ['계란', '두부', '양파', '대파', '김치', '밥', '감자', '당근', '돼지고기', '우유', '버섯', '참치캔', '치즈', '청양고추'];

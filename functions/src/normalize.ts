import { DICT, STRIP_MODIFIERS } from './shared/ingredientDict';
import type { Ingredient } from './shared/recipe';

// 서버가 저장하기 전에 재료 이름을 정리한다: 이름은 대표 이름, 손질은 분량 끝 괄호.
const flat = (s: string) => s.normalize('NFC').replace(/\s/g, '');

const CANON = new Map<string, string>();
for (const e of DICT) CANON.set(flat(e.name), e.name);
for (const e of DICT) for (const a of e.aliases) if (!CANON.has(flat(a))) CANON.set(flat(a), e.name);

// 손질로 보아 분량 옆에 남길 말. 나머지(냉동, 햇, 국산 …)는 버린다.
const PREP: Record<string, string> = {
  굵게다진: '굵게 다진 것',
  잘게다진: '잘게 다진 것',
  다진: '다진 것',
  채썬: '채 썬 것',
  깍둑썬: '깍둑 썬 것',
  어슷썬: '어슷 썬 것',
  송송썬: '송송 썬 것',
  잘게썬: '잘게 썬 것',
  얇게썬: '얇게 썬 것',
  편썬: '편 썬 것',
  편: '편 썬 것',
  썬: '썬 것',
  슬라이스: '슬라이스한 것',
  으깬: '으깬 것',
  깐: '깐 것',
  간: '간 것',
};

function split(name: string): { name: string; prep: string[] } {
  const out = splitRaw(name);
  // 이름이 통째로 비면("(선택)" 같은) 원래 이름을 쓴다. 빈 이름은 앱이 받지 않는다.
  return out.name ? out : { name: name.trim() || name, prep: [] };
}

function splitRaw(name: string): { name: string; prep: string[] } {
  let plain = flat(name.replace(/\([^)]*\)/g, ''));
  const prep: string[] = [];
  for (let round = 0; round < 2; round++) {
    const hit = CANON.get(plain);
    if (hit) return { name: hit, prep };
    const mod = STRIP_MODIFIERS.find(m => plain.startsWith(m) && plain.length - m.length >= 2);
    if (!mod) break;
    if (PREP[mod]) prep.push(PREP[mod]);
    plain = plain.slice(mod.length);
  }
  const hit = CANON.get(plain);
  if (hit) return { name: hit, prep };
  return { name: prep.length > 0 || plain !== flat(name) ? plain : name.trim(), prep };
}

/** 재료 사전에 있는 이름(별칭 포함)인가 */
export const isKnownIngredient = (name: string): boolean => CANON.has(flat(split(name).name));

export const normalizeName = (name: string): string => split(name).name;

export function normalizeIngredient(i: Ingredient): Ingredient {
  const { name, prep } = split(i.name);
  const note = prep[0];
  const amount = note && !i.amount?.includes('(') ? (i.amount ? `${i.amount} (${note})` : `(${note})`) : i.amount;
  const { amount: _drop, ...rest } = i;
  return { ...rest, name, ...(amount !== undefined && { amount }) };
}

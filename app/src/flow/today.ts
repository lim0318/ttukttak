import { missingOf } from '../shared/pantry';
import type { Recipe } from '../shared/recipe';

export type Pick = { recipe: Recipe; missing: string[] };

/** 이보다 많이 모자라면 오늘 만들 요리로 권하지 않는다. */
const MAX_MISSING = 2;
/** 최근에 만든 것으로 치는 기간 */
export const RECENT_MS = 7 * 24 * 3600 * 1000;

/** 오늘 권할 요리. 지금 만들 수 있는 것이 있으면 그것만, 없으면 조금 모자란 것을 적게 모자란 순서로 준다. */
export function pickToday(recipes: Recipe[], pantry: string[], skip: Set<string>): Pick[] {
  const picks = recipes
    .flatMap(recipe => {
      const missing = skip.has(recipe.videoId) ? null : missingOf(recipe, pantry);
      return missing && missing.length <= MAX_MISSING ? [{ recipe, missing }] : [];
    })
    .sort((a, b) => a.missing.length - b.missing.length);
  const ready = picks.filter(p => p.missing.length === 0);
  return ready.length > 0 ? ready : picks;
}

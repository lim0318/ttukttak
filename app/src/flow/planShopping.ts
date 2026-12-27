import { listCooked } from '../db/cooked';
import { getState } from '../db/meta';
import { listPlan } from '../db/plan';
import type { Db } from '../db/recipes';
import { addFromRecipe, listPantry, listRows } from '../db/shopping';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { planDays, toDay } from '../shared/week';
import { shoppingItems } from './addToShopping';

type Group = { recipe: Recipe; times: number; items: { name: string; amount?: string }[] };

// 오늘부터 다음 주 토요일까지의 계획을 레시피별 횟수로 묶고, 그 횟수만큼 양을 곱한 재료를 만든다.
async function groups(db: Db, today: Date): Promise<Group[]> {
  const last = planDays(today)[13];
  // 그날 이미 만든 요리의 재료는 다시 살 필요가 없다.
  const cooked = new Set((await listCooked(db)).map(c => `${c.day} ${c.videoId}`));
  const plan = (await listPlan(db, toDay(today))).filter(p => p.day <= last && !cooked.has(`${p.day} ${p.recipe.videoId}`));
  const pantry = await listPantry(db);
  const byId = new Map<string, Group>();
  for (const { recipe } of plan) {
    const group = byId.get(recipe.videoId);
    if (group) group.times += 1;
    else byId.set(recipe.videoId, { recipe, times: 1, items: [] });
  }
  for (const group of byId.values()) {
    group.items = shoppingItems(group.recipe, await getState(db, group.recipe.videoId), pantry, group.times);
  }
  return [...byId.values()];
}

const countNames = (all: Group[]): number => new Set(all.flatMap(g => g.items.map(i => i.name.trim()))).size;

/** 담으면 장보기에 들어갈 재료 수(이름이 같으면 하나) */
export async function planShoppingCount(db: Db, today: Date): Promise<number> {
  return countNames(await groups(db, today));
}

/** 지금 계획의 재료가 같은 양으로 모두 장보기에 있는지. 빼거나 계획이 바뀌면 다시 false */
export async function planShopped(db: Db, today: Date): Promise<boolean> {
  const rows = await listRows(db);
  const have = new Set(rows.map(r => JSON.stringify([r.videoId, r.name, r.amount ?? ''])));
  const want = (await groups(db, today)).flatMap(g =>
    g.items.filter(i => i.name.trim()).map(i => JSON.stringify([g.recipe.videoId, i.name.trim(), i.amount ?? ''])),
  );
  return want.length > 0 && want.every(w => have.has(w));
}

/** 계획의 재료를 요리별로 장보기에 담고, 담은 재료 수를 돌려준다. */
export async function addPlanToShopping(db: Db, today: Date): Promise<number> {
  const all = await groups(db, today);
  for (const g of all) await addFromRecipe(db, g.recipe.videoId, displayName(g.recipe), g.items);
  return countNames(all);
}

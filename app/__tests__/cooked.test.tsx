import { addCooked, hideCooked, listCooked, showCooked } from '../src/db/cooked';
import type { Db } from '../src/db/recipes';
import type { Recipe } from '../src/shared/recipe';

const stew = { videoId: 'bbbbbbbbbbb', title: '김치찌개', channel: '채널', createdAt: 1, durationSec: 100, ingredients: [], steps: [] } as Recipe;
const at = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();
let log: { videoId: string; name: string; cookedAt: number }[] = [];
let reviews: { id: string; videoId: string; stars: number; text: string; createdAt: number }[] = [];
let recipes: Recipe[] = [];
let hidden: { day: string; videoId: string }[] = [];
const mockDb = {
  getAllAsync: async (sql: string) =>
    sql.includes('cook_hidden') ? hidden : sql.includes('cook_log') ? log : sql.includes('reviews') ? reviews : recipes.map(r => ({ json: JSON.stringify(r) })),
  runAsync: async (sql: string, ...args: any[]) => {
    if (sql.startsWith('DELETE FROM cook_hidden')) hidden = hidden.filter(h => h.day !== args[0] || h.videoId !== args[1]);
    else if (sql.includes('cook_hidden')) hidden.push({ day: args[0], videoId: args[1] });
    else log.push({ videoId: args[0], name: args[1], cookedAt: args[2] });
  },
} as unknown as Db;

beforeEach(() => {
  log = [];
  reviews = [];
  hidden = [];
  recipes = [stew];
  jest.useFakeTimers({
    now: new Date(2026, 11, 27, 9),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
});
afterEach(() => jest.useRealTimers());

test('같은 날 같은 요리는 한 번만 적는다', async () => {
  await addCooked(mockDb, stew, at(20, 9));
  await addCooked(mockDb, stew, at(20, 19));
  await addCooked(mockDb, stew, at(21));
  expect(log).toHaveLength(2);
});

test('적기 전의 후기도 만든 날로 치고, 지운 레시피의 기록은 남는다', async () => {
  reviews = [{ id: '1', videoId: stew.videoId, stars: 5, text: '맛있다', createdAt: at(3) }];
  log = [{ videoId: 'ccccccccccc', name: '지운 요리', cookedAt: at(4) }];
  expect((await listCooked(mockDb)).map(c => [c.day, c.name, c.review?.stars])).toEqual([
    ['2026-12-04', '지운 요리', undefined],
    ['2026-12-03', '김치찌개', 5],
  ]);
});

test('지우면 후기는 두고 안 보이며, 되돌리거나 그날 다시 만들면 보인다', async () => {
  reviews = [{ id: '1', videoId: stew.videoId, stars: 5, text: '', createdAt: at(27, 8) }];
  await hideCooked(mockDb, '2026-12-27', stew.videoId);
  expect(await listCooked(mockDb)).toEqual([]);
  expect(reviews).toHaveLength(1);
  await showCooked(mockDb, '2026-12-27', stew.videoId);
  expect(await listCooked(mockDb)).toHaveLength(1);
  await hideCooked(mockDb, '2026-12-27', stew.videoId);
  await addCooked(mockDb, stew, at(27, 19));
  expect(await listCooked(mockDb)).toHaveLength(1);
});

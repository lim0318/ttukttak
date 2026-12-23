import { DatabaseSync } from 'node:sqlite';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CookView from '../src/components/CookView';
import { getSettings, setSetting } from '../src/db/meta';
import { initDb, type Db } from '../src/db/recipes';
import { addFromRecipe, addManual, clearAll, listByDish, listShopping, removeDish, setPantry } from '../src/db/shopping';
import { homeList } from '../src/flow/homeList';
import { playerHtml } from '../src/player/playerHtml';
import { cuisineOf } from '../src/shared/category';
import { validateAnalysis, type Recipe } from '../src/shared/recipe';

jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void db.exec(sql),
    runAsync: async (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: any[]) => db.prepare(sql).get(...p) ?? null,
  } as unknown as Db;
}
let db: Db;
beforeEach(async () => { db = memoryDb(); await initDb(db); });

test('장보기를 요리별로 나눠 보고, 요리 하나만 뺄 수 있다', async () => {
  await addFromRecipe(db, 'a', '두부조림', [{ name: '두부', amount: '1모' }]);
  await addManual(db, '우유');
  await addFromRecipe(db, 'b', '볶음', [{ name: '두부', amount: '2모' }]);
  const groups = await listByDish(db);
  expect(groups.map(g => [g.dish, g.videoId, g.lines.map(l => `${l.name} ${l.amount}`.trim())])).toEqual([
    ['두부조림', 'a', ['두부 1모']],
    ['볶음', 'b', ['두부 2모']],
    ['직접 적은 것', null, ['우유']],
  ]);
  await removeDish(db, 'a');
  expect((await listByDish(db)).map(g => g.dish)).toEqual(['볶음', '직접 적은 것']);
  await removeDish(db, null);
  expect((await listByDish(db)).map(g => g.dish)).toEqual(['볶음']);
});

test('전체 지우기는 목록만 지우고 집에 있는 재료는 기억한다', async () => {
  await setPantry(db, '간장', true);
  await addManual(db, '우유');
  await clearAll(db);
  expect(await listShopping(db)).toEqual([]);
  await addFromRecipe(db, 'a', '가', [{ name: '간장' }]);
  expect((await listShopping(db))[0].checked).toBe(true);
});

const make = (videoId: string, cuisine?: string, category?: string): Recipe => ({
  videoId, title: videoId, channel: '', createdAt: 1, durationSec: 10, ingredients: [], steps: [], cuisine, category,
});

test('나라와 종류를 함께 거른다', () => {
  const list = [make('a', '한식', '밥'), make('b', '베트남', '면'), make('c', undefined, '면')];
  expect(cuisineOf(list[2])).toBe('기타');
  expect(homeList(list, '', '전체', '베트남')).toEqual([list[1]]);
  expect(homeList(list, '', '면', '전체')).toEqual([list[1], list[2]]);
  expect(homeList(list, '', '밥', '베트남')).toEqual([]);
});

test('cuisine 은 글이어야 한다', () => {
  const base = { isCooking: false, durationSec: 1, ingredients: [], steps: [] };
  expect(validateAnalysis({ ...base, cuisine: '한식' }).ok).toBe(true);
  expect(validateAnalysis({ ...base, cuisine: 1 }).ok).toBe(false);
});

test('재생 속도를 저장한다', async () => {
  expect((await getSettings(db)).playbackRate).toBe(1);
  await setSetting(db, 'playbackRate', 0.75);
  expect((await getSettings(db)).playbackRate).toBe(0.75);
});

test('플레이어가 속도를 받고, 준비 전에 받은 속도도 적용한다', () => {
  const script = /<script id="app">([\s\S]*?)<\/script>/.exec(playerHtml('aaaaaaaaaaa'))![1];
  const rates: number[] = [];
  let events: any;
  const player = { setPlaybackRate: (r: number) => rates.push(r) };
  const win: any = {};
  const YT = { Player: function (_: string, o: any) { events = o.events; return player; }, PlayerState: { ENDED: 0 } };
  new Function('window', 'YT', 'setInterval', script)(win, YT, () => {});
  win.setRate(0.5);
  win.onYouTubeIframeAPIReady();
  events.onReady();
  win.setRate(1.5);
  expect(rates).toEqual([0.5, 1.5]);
});

test('요리 화면의 속도 버튼', async () => {
  const onRate = jest.fn();
  const recipe = { ...make('a'), steps: [{ text: '썬다', ingredients: [], startSec: 1, endSec: 2 }] };
  await render(<CookView recipe={recipe} onChange={() => {}} rate={1} onRate={onRate} />);
  await fireEvent.press(screen.getByRole('button', { name: '재생 속도 1배' }));
  expect(screen.getByRole('button', { name: '1배' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: '0.75배' }));
  expect(onRate).toHaveBeenCalledWith(0.75);
});

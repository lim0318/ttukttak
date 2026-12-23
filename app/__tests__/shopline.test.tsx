import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DatabaseSync } from 'node:sqlite';
import Shopping from '../src/app/(tabs)/shopping';
import DialogHost, { closeDialog, currentDialog, hideSnack } from '../src/components/dialogs';
import { initDb, type Db } from '../src/db/recipes';
import { addFromRecipe, addManual, listPantry, listShopping, setPantry } from '../src/db/shopping';
import { eul } from '../src/shared/josa';

let mockDb: Db;
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));

function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void db.exec(sql),
    runAsync: async (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: any[]) => db.prepare(sql).get(...p) ?? null,
  } as unknown as Db;
}

beforeEach(async () => {
  mockDb = memoryDb();
  await initDb(mockDb);
  await addFromRecipe(mockDb, 'a', '김치볶음밥', [{ name: '김치', amount: '1컵' }, { name: '마요네즈', amount: '4큰술' }]);
  await addManual(mockDb, '주방세제');
  closeDialog();
  hideSnack();
});
afterEach(() => hideSnack());

type Menu = { title: string; items: { label: string; onPress: () => unknown }[] };
const names = async () => (await listShopping(mockDb)).map(l => l.name);
const settle = () => new Promise(resolve => setImmediate(resolve));
const open = async (name: string) => {
  await render(
    <>
      <Shopping />
      <DialogHost />
    </>,
  );
  await fireEvent(await screen.findByRole('checkbox', { name }), 'longPress');
  return currentDialog() as Menu;
};
const pick = async (menu: Menu, label: string) => {
  await act(async () => {
    closeDialog();
    menu.items.find(i => i.label === label)!.onPress();
    await settle();
  });
};

test('을·를은 받침에 맞춘다', () => {
  expect(eul('두부')).toBe('두부를');
  expect(eul('당근')).toBe('당근을');
  expect(eul('mayo')).toBe('mayo를');
});

test('재료를 길게 누르면 그 재료 메뉴가 열린다', async () => {
  const menu = await open('마요네즈');
  expect(menu.title).toBe('마요네즈');
  expect(menu.items.map(i => i.label)).toEqual(['냉장고에 있어요', '쿠팡에서 찾기', '이 재료 빼기']);
  // 장바구니 그림은 이 앱의 장보기와 헷갈려서, 밖으로 나가는 표시를 쓴다.
  expect(menu.items[1]).toMatchObject({ icon: 'external' });
});

test('이 재료 빼기는 그것만 빼고, 되돌리면 제자리에 돌아온다', async () => {
  const menu = await open('마요네즈');
  await pick(menu, '이 재료 빼기');
  expect(await names()).toEqual(['김치', '주방세제']);
  screen.getByText('마요네즈를 뺐어요');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: '되돌리기' }));
    await settle();
  });
  expect(await names()).toEqual(['김치', '마요네즈', '주방세제']);
  screen.getByRole('checkbox', { name: '마요네즈' });
});

test('냉장고에 있어요는 냉장고에 넣고 목록에서 빼며, 되돌리면 둘 다 돌아온다', async () => {
  const menu = await open('마요네즈');
  await pick(menu, '냉장고에 있어요');
  expect(await listPantry(mockDb)).toEqual(['마요네즈']);
  expect(await names()).toEqual(['김치', '주방세제']);
  screen.getByText('마요네즈를 냉장고에 넣었어요');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: '되돌리기' }));
    await settle();
  });
  expect(await listPantry(mockDb)).toEqual([]);
  expect(await names()).toEqual(['김치', '마요네즈', '주방세제']);
});

test('이미 냉장고에 있던 것은 되돌려도 냉장고에 남는다', async () => {
  await setPantry(mockDb, '주방세제', true);
  const menu = await open('주방세제');
  await pick(menu, '냉장고에 있어요');
  screen.getByText('주방세제를 목록에서 뺐어요');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: '되돌리기' }));
    await settle();
  });
  expect(await listPantry(mockDb)).toEqual(['주방세제']);
});

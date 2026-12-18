import { getRecipe, listRecipes, saveRecipe } from '../src/db/recipes';
import { seedSamples } from '../src/dev/seed';
import { homeList } from '../src/flow/homeList';

const mockStore = new Map<string, any>();
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [...mockStore.values()]),
  getRecipe: jest.fn(async (_: unknown, id: string) => mockStore.get(id) ?? null),
  saveRecipe: jest.fn(async (_: unknown, r: any) => void mockStore.set(r.videoId, r)),
}));

const env = process.env.EXPO_PUBLIC_SAMPLES;
beforeAll(() => { process.env.EXPO_PUBLIC_SAMPLES = '1'; });
afterAll(() => { process.env.EXPO_PUBLIC_SAMPLES = env; });

test('예시 레시피는 요리 이름으로 찾아진다', async () => {
  mockStore.clear();
  await seedSamples({} as never);
  expect(homeList([...mockStore.values()], '덮밥', '전체').map(r => r.dishName)).toEqual(['목살덮밥']);
});

test('이미 넣어 둔 예시는 빈 값만 채우고 고친 값은 둔다', async () => {
  mockStore.clear();
  mockStore.set('z9HEpeboXYk', { videoId: 'z9HEpeboXYk', title: '긴 제목', ingredients: [], cuisine: '일식' });
  await seedSamples({} as never);
  expect(mockStore.get('z9HEpeboXYk')).toMatchObject({ title: '긴 제목', dishName: '목살덮밥', cuisine: '일식' });
  expect(mockStore.size).toBe(1);
});

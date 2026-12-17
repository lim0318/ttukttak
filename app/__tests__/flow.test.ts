import { ApiError, requestAnalysis } from '../src/api/analyze';
import { addRecipe } from '../src/flow/addRecipe';
import { getRecipe, saveRecipe } from '../src/db/recipes';

jest.mock('../src/db/recipes', () => {
  const store = new Map();
  return {
    getRecipe: jest.fn(async (_: unknown, id: string) => store.get(id) ?? null),
    saveRecipe: jest.fn(async (_: unknown, r: any) => void store.set(r.videoId, r)),
  };
});
const db = {} as any;
const recipe = (videoId: string) => ({ videoId }) as any;
const live = () => new AbortController().signal;

test('existing video is not analyzed again', async () => {
  await saveRecipe(db, recipe('old'));
  const request = jest.fn();
  expect(await addRecipe(db, 'old', live(), request)).toBe('exists');
  expect(request).not.toHaveBeenCalled();
});
test('saves a new analysis', async () => {
  expect(await addRecipe(db, 'new', live(), async () => recipe('new'))).toBe('saved');
  expect(await getRecipe(db, 'new')).not.toBeNull();
});
test('a late response after cancel is not saved', async () => {
  const c = new AbortController();
  const request = async () => { c.abort(); return recipe('late'); };
  expect(await addRecipe(db, 'late', c.signal, request)).toBe('cancelled');
  expect(await getRecipe(db, 'late')).toBeNull();
});
test('errors pass through', async () => {
  const request = async () => { throw new ApiError('quota'); };
  await expect(addRecipe(db, 'x', live(), request)).rejects.toMatchObject({ code: 'quota' });
});

describe('requestAnalysis', () => {
  test('network failure is offline', async () => {
    global.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); }) as any;
    await expect(requestAnalysis('x', live())).rejects.toMatchObject({ code: 'offline' });
  });
  test('server error code is kept', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => ({ error: 'not_public' }) })) as any;
    await expect(requestAnalysis('x', live())).rejects.toMatchObject({ code: 'not_public' });
  });
});

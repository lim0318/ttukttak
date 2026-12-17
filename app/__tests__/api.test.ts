import { requestAnalysis } from '../src/api/analyze';

jest.mock('../src/api/model', () => ({ generate: jest.fn() }));

const good = { isCooking: true, durationSec: 100, ingredients: [{ name: '양파' }],
  steps: [{ text: '볶기', ingredients: ['양파'], startSec: 1, endSec: 2 }] };
const ID = 'dQw4w9WgXcQ';
const live = () => new AbortController().signal;
const oembed = (status = 200) =>
  jest.fn(async () => ({ ok: status === 200, status, json: async () => ({ title: '제목', author_name: '채널' }) })) as any;
const says = (...values: unknown[]) => {
  const f = jest.fn<Promise<string>, [string]>();
  values.forEach(v => (v instanceof Error ? f.mockRejectedValueOnce(v) : f.mockResolvedValueOnce(JSON.stringify(v))));
  return f;
};
const aiError = (status: number) => Object.assign(new Error('AI'), { customErrorData: { status } });

test('returns a recipe with title and channel', async () => {
  const generate = says(good);
  const recipe = await requestAnalysis(ID, live(), { fetch: oembed(), generate });
  expect(recipe).toMatchObject({ videoId: ID, title: '제목', channel: '채널', durationSec: 100 });
  expect(recipe).not.toHaveProperty('isCooking');
  expect(generate).toHaveBeenCalledWith(ID);
});
test('drops the dish label when there is only one dish', async () => {
  const one = { ...good, ingredients: [{ dish: '볶음', name: '양파' }], steps: [{ ...good.steps[0], dish: '볶음' }] };
  const recipe = await requestAnalysis(ID, live(), { fetch: oembed(), generate: says(one) });
  expect(recipe.steps[0].dish).toBeUndefined();
  expect(recipe.ingredients[0].dish).toBeUndefined();
});
test('retries once on invalid output', async () => {
  const generate = says({ nope: 1 }, good);
  await requestAnalysis(ID, live(), { fetch: oembed(), generate });
  expect(generate).toHaveBeenCalledTimes(2);
});
test.each([
  ['analysis_failed', says({}, {}), oembed()],
  ['not_cooking', says({ ...good, isCooking: false }), oembed()],
  ['quota', says(aiError(429)), oembed()],
  ['busy', says(aiError(503)), oembed()],
  ['unauthorized', says(aiError(403)), oembed()],
  ['analysis_failed', says(aiError(500)), oembed()],
  ['offline', says(new TypeError('Network request failed')), oembed()],
  ['not_public', says(good), oembed(401)],
])('fails with %s', async (code, generate, fetch) => {
  await expect(requestAnalysis(ID, live(), { fetch, generate })).rejects.toMatchObject({ code });
});
test('a private video does not use the model', async () => {
  const generate = says(good);
  await requestAnalysis(ID, live(), { fetch: oembed(404), generate }).catch(() => {});
  expect(generate).not.toHaveBeenCalled();
});
test('gives up after five minutes', async () => {
  jest.useFakeTimers();
  const generate = () => new Promise<string>(() => {});
  const pending = expect(requestAnalysis(ID, live(), { fetch: oembed(), generate })).rejects.toMatchObject({ code: 'timeout' });
  await jest.advanceTimersByTimeAsync(300_000);
  await pending;
  jest.useRealTimers();
});

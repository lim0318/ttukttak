import { requestAnalysis } from '../src/api/analyze';
import { errorMessage } from '../src/flow/messages';

jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));

const server = {
  videoId: 'dQw4w9WgXcQ',
  title: '제목',
  channel: '채널',
  durationSec: 100,
  ingredients: [{ name: '양파' }],
  steps: [{ text: '볶기', ingredients: ['양파'], startSec: 1, endSec: 2 }],
};
const ID = 'dQw4w9WgXcQ';
const live = () => new AbortController().signal;
const says = (...values: unknown[]) => {
  const f = jest.fn<Promise<unknown>, [string]>();
  values.forEach(v => (v instanceof Error ? f.mockRejectedValueOnce(v) : f.mockResolvedValueOnce(v)));
  return f as any;
};
const ok = (recipe: unknown = server) => ({ ok: true, fromCache: false, recipe });
const no = (code: string) => ({ ok: false, code });

test('returns the recipe the server saved, stamped with the time it was added', async () => {
  const call = says(ok());
  const before = Date.now();
  const recipe = await requestAnalysis(ID, live(), { call });
  expect(recipe).toMatchObject({ videoId: ID, title: '제목', channel: '채널', durationSec: 100 });
  expect(recipe.createdAt).toBeGreaterThanOrEqual(before);
  expect(call).toHaveBeenCalledWith(ID);
});

test('keeps noEmbed from the server', async () => {
  const recipe = await requestAnalysis(ID, live(), { call: says(ok({ ...server, noEmbed: true })) });
  expect(recipe.noEmbed).toBe(true);
});

test.each([
  ['not_cooking', 'not_cooking'],
  ['not_public', 'not_public'],
  ['too_long', 'too_long'],
  ['daily_limit', 'daily_limit'],
  ['attempt_limit', 'attempt_limit'],
  ['video_failed_today', 'video_failed_today'],
  ['budget', 'budget'],
  ['busy', 'busy'],
  ['unauthenticated', 'unauthorized'],
  ['invalid', 'analysis_failed'],
  ['analysis_failed', 'analysis_failed'],
  ['something_new', 'analysis_failed'],
])('server code %s becomes %s', async (code, expected) => {
  await expect(requestAnalysis(ID, live(), { call: says(no(code)) })).rejects.toMatchObject({ code: expected });
});

test.each([
  ['unauthorized', Object.assign(new Error('x'), { code: 'unauthenticated' })],
  ['unauthorized', Object.assign(new Error('x'), { code: 'permission-denied' })],
  ['timeout', Object.assign(new Error('x'), { code: 'deadline-exceeded' })],
  ['offline', Object.assign(new Error('x'), { code: 'unavailable' })],
  ['unauthorized', Object.assign(new Error('x'), { code: 'functions/unauthenticated' })],
  ['unauthorized', Object.assign(new Error('x'), { code: 'functions/permission-denied' })],
  ['timeout', Object.assign(new Error('x'), { code: 'functions/deadline-exceeded' })],
  ['offline', Object.assign(new Error('x'), { code: 'functions/unavailable' })],
  ['offline', new TypeError('Network request failed')],
  ['analysis_failed', new Error('boom')],
])('thrown errors become %s', async (expected, error) => {
  await expect(requestAnalysis(ID, live(), { call: says(error) })).rejects.toMatchObject({ code: expected });
});

test('a malformed recipe from the server is a failure, not a saved recipe', async () => {
  await expect(requestAnalysis(ID, live(), { call: says(ok({ videoId: ID, title: 'x' })) })).rejects.toMatchObject({ code: 'analysis_failed' });
});

test('gives up after five minutes', async () => {
  jest.useFakeTimers();
  const pending = expect(requestAnalysis(ID, live(), { call: () => new Promise(() => {}) })).rejects.toMatchObject({ code: 'timeout' });
  await jest.advanceTimersByTimeAsync(300_000);
  await pending;
  jest.useRealTimers();
});

test('cancelling stops waiting', async () => {
  const controller = new AbortController();
  const pending = expect(requestAnalysis(ID, controller.signal, { call: () => new Promise(() => {}) })).rejects.toMatchObject({ code: 'cancelled' });
  controller.abort();
  await pending;
});

test.each(['too_long', 'daily_limit', 'attempt_limit', 'video_failed_today', 'budget'])('%s has a short plain message', code => {
  const message = errorMessage(code);
  expect(message).not.toBe(errorMessage('unknown'));
  expect(message).not.toMatch(/AI|분석|생성|추출|App Check/);
});

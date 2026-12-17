import { expect, test, vi } from 'vitest';
import { handle, type Env } from '../src/index';
import { AnalyzeError } from '../src/gemini';

const analysis = { isCooking: true, durationSec: 100, ingredients: [{ name: '양파' }],
  steps: [{ text: '볶기', ingredients: ['양파'], startSec: 1, endSec: 2 }] };
function env(used = 0): Env & { store: Map<string, string> } {
  const store = new Map<string, string>();
  if (used) store.set(new Date().toISOString().slice(0, 10), String(used));
  return { GEMINI_API_KEY: 'k', APP_TOKEN: 't', GEMINI_MODEL: 'm', DAILY_LIMIT: '20', store,
    USAGE: { get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => void store.set(k, v) } };
}
const req = (body: unknown = { videoId: 'dQw4w9WgXcQ' }, token = 't') =>
  new Request('https://x/analyze', { method: 'POST', headers: { 'x-app-token': token }, body: JSON.stringify(body) });
const oembed = (status = 200) => vi.fn(async () => new Response(JSON.stringify({ title: '제목', author_name: '채널' }), { status }));
const analyze = () => vi.fn(async () => analysis);
const code = async (r: Response) => [r.status, ((await r.json()) as { error?: string }).error];

test('returns a recipe and counts usage', async () => {
  const e = env();
  const r = await handle(req(), e, { fetch: oembed(), analyze: analyze() });
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ videoId: 'dQw4w9WgXcQ', title: '제목', channel: '채널', durationSec: 100 });
  expect(e.store.get(new Date().toISOString().slice(0, 10))).toBe('1');
});
test('a repeated request returns the cached result without calling gemini', async () => {
  const e = env();
  const a = analyze();
  const first = await (await handle(req(), e, { fetch: oembed(), analyze: a })).json();
  const second = await handle(req(), e, { fetch: oembed(), analyze: a });
  expect(await second.json()).toEqual(first);
  expect(a).toHaveBeenCalledTimes(1);
  expect(e.store.get(new Date().toISOString().slice(0, 10))).toBe('1');
});
test('rejects a wrong token', async () =>
  expect(await code(await handle(req(undefined, 'no'), env(), { fetch: oembed(), analyze: analyze() }))).toEqual([401, 'unauthorized']));
test('rejects a bad video id', async () =>
  expect(await code(await handle(req({ videoId: '../x' }), env(), { fetch: oembed(), analyze: analyze() }))).toEqual([400, 'bad_request']));
test('daily limit does not call gemini', async () => {
  const a = analyze();
  expect(await code(await handle(req(), env(20), { fetch: oembed(), analyze: a }))).toEqual([429, 'daily_limit']);
  expect(a).not.toHaveBeenCalled();
});
test('private video does not call gemini', async () => {
  const a = analyze();
  expect(await code(await handle(req(), env(), { fetch: oembed(401), analyze: a }))).toEqual([404, 'not_public']);
  expect(a).not.toHaveBeenCalled();
});
test('not a cooking video', async () => {
  const a = vi.fn(async () => ({ ...analysis, isCooking: false }));
  expect(await code(await handle(req(), env(), { fetch: oembed(), analyze: a }))).toEqual([422, 'not_cooking']);
});
test.each([['quota', 429, 'quota'], ['busy', 503, 'busy'], ['bad_output', 502, 'analysis_failed'], ['upstream', 502, 'analysis_failed']] as const)(
  'maps %s', async (thrown, status, error) => {
    const a = vi.fn(async () => { throw new AnalyzeError(thrown); });
    expect(await code(await handle(req(), env(), { fetch: oembed(), analyze: a }))).toEqual([status, error]);
  });

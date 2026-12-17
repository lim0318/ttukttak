import { expect, test, vi } from 'vitest';
import { analyzeVideo } from '../src/gemini';

const env = { GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.8-flash' };
const good = { isCooking: true, durationSec: 100, ingredients: [{ name: '양파' }],
  steps: [{ text: '볶으세요', ingredients: ['양파'], startSec: 10, endSec: 20 }] };
const reply = (value: unknown) =>
  new Response(JSON.stringify({ steps: [
    { type: 'thought', content: [{ type: 'text', text: 'ignore me' }] },
    { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(value) }] },
  ] }));

test('returns analysis and sends the video to interactions', async () => {
  const f = vi.fn(async () => reply(good));
  expect(await analyzeVideo('dQw4w9WgXcQ', env, f)).toEqual(good);
  const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
  expect(init.headers).toMatchObject({ 'x-goog-api-key': 'k', 'Api-Revision': '2026-05-20' });
  const body = JSON.parse(init.body as string);
  expect(body.model).toBe('gemini-3.8-flash');
  expect(body.input[1]).toEqual({ type: 'video', uri: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  expect(body.response_format.mime_type).toBe('application/json');
});

test('retries once on invalid output', async () => {
  const bad = { ...good, steps: [{ ...good.steps[0], startSec: '1:12' }] };
  const f = vi.fn().mockResolvedValueOnce(reply(bad)).mockResolvedValueOnce(reply(good));
  expect(await analyzeVideo('dQw4w9WgXcQ', env, f)).toEqual(good);
  expect(f).toHaveBeenCalledTimes(2);
});

test('does not retry when the first call was already slow', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(101_000);
  const f = vi.fn(async () => reply({ nope: true }));
  await expect(analyzeVideo('dQw4w9WgXcQ', env, f)).rejects.toMatchObject({ code: 'bad_output' });
  expect(f).toHaveBeenCalledTimes(1);
  now.mockRestore();
});

test('fails after two invalid outputs', async () => {
  const f = vi.fn(async () => reply({ nope: true }));
  await expect(analyzeVideo('dQw4w9WgXcQ', env, f)).rejects.toMatchObject({ code: 'bad_output' });
  expect(f).toHaveBeenCalledTimes(2);
});

test.each([[429, 'quota'], [503, 'busy'], [500, 'upstream']])('maps %i to %s without retry', async (status, code) => {
  const f = vi.fn(async () => new Response('{"error":{"message":"x"}}', { status }));
  await expect(analyzeVideo('dQw4w9WgXcQ', env, f)).rejects.toMatchObject({ code });
  expect(f).toHaveBeenCalledTimes(1);
});

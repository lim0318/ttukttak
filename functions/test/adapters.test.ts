import { describe, expect, it, vi } from 'vitest';
import { firestoreStore } from '../src/adapters/firestore';
import { geminiRest } from '../src/adapters/gemini';
import { parseIsoDuration, youtubeDuration, youtubeSearch } from '../src/adapters/youtube';
import { oembedFetch } from '../src/adapters/oembed';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const good = {
  isCooking: true,
  durationSec: 120,
  ingredients: [{ name: '두부' }],
  steps: [{ text: '굽는다', ingredients: ['두부'], startSec: 0, endSec: 30 }],
};
const reply = (text: string, prompt = 1000, out = 200, thoughts = 50) =>
  json({ candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: prompt, candidatesTokenCount: out, thoughtsTokenCount: thoughts } });

describe('oembed', () => {
  const run = (res: Response) => oembedFetch(vi.fn(async () => res) as unknown as typeof fetch)('AAAAAAAAAAA');
  it('gives the request a timeout', async () => {
    const f = vi.fn(async () => json({ title: 't', author_name: 'c' }));
    await oembedFetch(f as unknown as typeof fetch)('AAAAAAAAAAA');
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBeDefined();
  });
  it('maps statuses', async () => {
    expect(await run(json({ title: 't', author_name: 'c' }))).toEqual({ status: 'ok', title: 't', channel: 'c' });
    expect(await run(json({}, 401))).toEqual({ status: 'no_embed' });
    expect(await run(json({}, 403))).toEqual({ status: 'not_public' });
    expect(await run(json({}, 404))).toEqual({ status: 'not_public' });
    expect(await run(json({}, 500))).toEqual({ status: 'error' });
  });
});

describe('gemini adapter', () => {
  const make = (fetchFn: unknown) => geminiRest({ apiKey: 'k', model: 'm' }, fetchFn as typeof fetch);

  it('returns the analysis and counts tokens including thinking', async () => {
    const f = vi.fn(async () => reply(JSON.stringify(good)));
    const out = await make(f)('AAAAAAAAAAA');
    expect(out.analysis.isCooking).toBe(true);
    expect(out).toMatchObject({ inputTokens: 1000, outputTokens: 250 });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('models/m:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    expect(String(init.body)).toContain('https://www.youtube.com/watch?v=AAAAAAAAAAA');
  });

  it('reads times written as minutes:seconds and turns them into seconds', async () => {
    const clocky = { isCooking: true, duration: '5:43', ingredients: [{ name: '두부' }], steps: [{ text: '굽는다', ingredients: ['두부'], start: '1:12', end: '1:35' }] };
    const out = await make(vi.fn(async () => reply(JSON.stringify(clocky))))('AAAAAAAAAAA');
    expect(out.analysis.durationSec).toBe(343);
    expect(out.analysis.steps[0]).toMatchObject({ startSec: 72, endSec: 95 });
  });

  it('retries once on invalid JSON and sums the tokens of both calls', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply('not json')).mockResolvedValueOnce(reply(JSON.stringify(good)));
    const out = await make(f)('AAAAAAAAAAA');
    expect(f).toHaveBeenCalledTimes(2);
    expect(out.inputTokens).toBe(2000);
  });

  it('throws bad_output after two bad answers', async () => {
    const f = vi.fn(async () => reply('{"isCooking":true}'));
    await expect(make(f)('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'bad_output' });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('carries the tokens it already used when it finally fails', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply('nope')).mockResolvedValueOnce(json({}, 503));
    await expect(make(f)('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'busy', inputTokens: 1000, outputTokens: 250 });
    const g = vi.fn(async () => reply('{"isCooking":true}'));
    await expect(make(g)('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'bad_output', inputTokens: 2000, outputTokens: 500 });
  });

  it('asks for low media resolution, ordered fields, and gives every call a timeout', async () => {
    const f = vi.fn(async () => reply(JSON.stringify(good)));
    await make(f)('AAAAAAAAAAA');
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).generationConfig).not.toHaveProperty('mediaResolution');
    expect(JSON.parse(String(init.body)).generationConfig.responseSchema.propertyOrdering[0]).toBe('isCooking');
    expect(init.signal).toBeDefined();
  });

  it('maps http errors', async () => {
    await expect(make(async () => json({}, 429))('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'quota' });
    await expect(make(async () => json({}, 503))('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'busy' });
    await expect(make(async () => json({}, 400))('AAAAAAAAAAA')).rejects.toMatchObject({ code: 'upstream' });
  });
});

describe('firestore store', () => {
  const fakeDb = () => {
    const docs = new Map<string, unknown>();
    const ref = (path: string) => ({ path });
    return {
      docs,
      doc: (path: string) => ({
        ...ref(path),
        get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
        set: async (v: unknown) => void docs.set(path, v),
      }),
      runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) =>
        fn({
          get: async (r: { path: string }) => ({ exists: docs.has(r.path), data: () => docs.get(r.path) }),
          set: (r: { path: string }, v: unknown) => void docs.set(r.path, v),
        }),
    };
  };

  it('reads, writes and updates documents', async () => {
    const db = fakeDb();
    const s = firestoreStore(db as never);
    expect(await s.get('a/b')).toBeUndefined();
    await s.set('a/b', { n: 1 });
    expect(await s.get('a/b')).toEqual({ n: 1 });
    expect(await s.update<{ n: number }>('a/b', c => ({ n: (c?.n ?? 0) + 1 }))).toEqual({ n: 2 });
    expect(await s.update<{ n: number }>('a/new', c => ({ n: (c?.n ?? 0) + 1 }))).toEqual({ n: 1 });
  });
});

describe('youtube search adapter', () => {
  it('maps items and decodes entities', async () => {
    const f = vi.fn(async () => json({ items: [{ id: { videoId: 'AAAAAAAAAAA' }, snippet: { title: '김치 &amp; 찌개 &quot;맛&quot;', channelTitle: '채널', thumbnails: { medium: { url: 'http://t' } } } }, { id: {}, snippet: {} }] }));
    const out = await youtubeSearch('k', f as unknown as typeof fetch)('김치찌개');
    expect(out).toEqual([{ videoId: 'AAAAAAAAAAA', title: '김치 & 찌개 "맛"', channel: '채널', thumb: 'http://t' }]);
    const url = String((f.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('videoEmbeddable=true');
    // 10개나 50개나 검색 한도는 똑같이 한 번이라 최대로 받는다.
    expect(new URL(url).searchParams.get('maxResults')).toBe('50');
    expect(new URL(url).searchParams.get('q')).toBe('김치찌개 레시피');
  });
  it('throws code quota on quotaExceeded and upstream otherwise', async () => {
    const quota = async () => json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403);
    await expect(youtubeSearch('k', quota as unknown as typeof fetch)('x')).rejects.toMatchObject({ code: 'quota' });
    await expect(youtubeSearch('k', (async () => json({}, 500)) as unknown as typeof fetch)('x')).rejects.toMatchObject({ code: 'upstream' });
  });
});

describe('youtube duration', () => {
  it('parses ISO 8601 durations', () => {
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
    expect(parseIsoDuration('PT45S')).toBe(45);
    expect(parseIsoDuration('PT10M')).toBe(600);
    expect(parseIsoDuration('P0D')).toBe(0);
    expect(parseIsoDuration('nonsense')).toBeUndefined();
  });
  it('reads the length of a video, or undefined when unknown', async () => {
    const ok = async () => json({ items: [{ contentDetails: { duration: 'PT12M' } }] });
    expect(await youtubeDuration('k', ok as unknown as typeof fetch)('AAAAAAAAAAA')).toBe(720);
    expect(await youtubeDuration('k', (async () => json({ items: [] })) as unknown as typeof fetch)('AAAAAAAAAAA')).toBeUndefined();
    expect(await youtubeDuration('k', (async () => json({}, 500)) as unknown as typeof fetch)('AAAAAAAAAAA')).toBeUndefined();
  });
  it('decodes &amp;lt; as &lt; only once', async () => {
    const f = async () => json({ items: [{ id: { videoId: 'AAAAAAAAAAA' }, snippet: { title: 'a &amp;lt; b', channelTitle: '', thumbnails: {} } }] });
    expect((await youtubeSearch('k', f as unknown as typeof fetch)('x'))[0].title).toBe('a &lt; b');
  });
});

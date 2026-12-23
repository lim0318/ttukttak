import { describe, expect, it, vi } from 'vitest';
import { youtubeChannelImage } from '../src/adapters/youtube';
import { popularVideos, videoRatings, channelImages } from '../src/community';
import { handleAnalyze, handleRatings } from '../src/handlers';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo, withChannelImage } from '../src/videos';

const V = 'aaaaaaaaaaa';
const DAY = 86_400_000;
const video = () => newVideo({ videoId: V, status: 'ok', title: 't', channel: 'c', now: 0 });
const reply = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;

describe('youtubeChannelImage', () => {
  it('asks for the channel of the video and then its picture', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(reply({ items: [{ snippet: { channelId: 'C1' } }] }))
      .mockResolvedValueOnce(reply({ items: [{ snippet: { thumbnails: { medium: { url: 'https://i/img' } } } }] }));
    expect(await youtubeChannelImage('k', fetchFn)(V)).toBe('https://i/img');
    expect(String(fetchFn.mock.calls[1][0])).toContain('id=C1');
  });

  it('gives an empty string when there is no picture, and undefined when the request fails', async () => {
    expect(await youtubeChannelImage('k', vi.fn(async () => reply({ items: [] })))(V)).toBe('');
    expect(await youtubeChannelImage('k', vi.fn(async () => reply({}, false)))(V)).toBeUndefined();
    expect(await youtubeChannelImage('k', vi.fn(async () => Promise.reject(new Error('x'))))(V)).toBeUndefined();
  });
});

describe('withChannelImage', () => {
  it('fetches once, keeps it for 30 days, and tries again after a failure', async () => {
    const s = new MemoryStore();
    await putVideo(s, video());
    const get = vi.fn<(id: string) => Promise<string | undefined>>().mockResolvedValueOnce(undefined).mockResolvedValue('u1');
    expect((await withChannelImage(s, video(), get, DAY)).channelImage).toBeUndefined();
    expect((await withChannelImage(s, (await getVideo(s, V))!, get, DAY)).channelImage).toBe('u1');
    await withChannelImage(s, (await getVideo(s, V))!, get, 2 * DAY);
    expect(get).toHaveBeenCalledTimes(2);
    await withChannelImage(s, (await getVideo(s, V))!, get, 40 * DAY);
    expect(get).toHaveBeenCalledTimes(3);
  });
});

describe('channel pictures in replies', () => {
  it('are in popular, in the pictures for my list, and in the analyzed recipe', async () => {
    const s = new MemoryStore();
    await putVideo(s, { ...video(), verified: true });
    const get = async () => 'u1';
    expect((await popularVideos(s, 1000, get))[0].channelImage).toBe('u1');
    expect(await channelImages(s, [V, 'bbbbbbbbbbb'], get, 1000)).toEqual({ [V]: 'u1' });
    expect(await videoRatings(s, [V])).toEqual({});
    const out = await handleAnalyze(async () => ({ ok: true, fromCache: true, video: (await getVideo(s, V))! }), 'u', { videoId: V });
    expect(out.ok && out.recipe.channelImage).toBe('u1');
  });

  it('ratings reply carries them beside the ratings', async () => {
    const out = await handleRatings(async () => ({}), 'u', { videoIds: [V] }, async () => ({ [V]: 'u1' }));
    expect(out).toEqual({ ok: true, items: {}, images: { [V]: 'u1' } });
  });
});

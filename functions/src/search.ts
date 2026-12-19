import { createHash } from 'node:crypto';
import { config } from './config';
import type { Store } from './store';
import { dayKey } from './usage';
import { getVideo } from './videos';

export type SearchItem = { videoId: string; title: string; channel: string; thumb: string };
export type SearchResult =
  | { ok: true; items: (SearchItem & { analyzed: boolean; verified: boolean })[] }
  | { ok: false; code: 'search_quota' | 'search_limit' };

type Cached = { at: number; items: SearchItem[] };

const normalize = (q: string) => q.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');

/** 같은 검색어는 24시간 동안 유튜브를 다시 부르지 않는다. */
export async function searchVideos(
  deps: { store: Store; fetchSearch: (query: string) => Promise<SearchItem[]> },
  { query, uid, now, admin }: { query: string; uid: string; now: number; admin?: boolean },
): Promise<SearchResult> {
  const q = normalize(query);
  const path = `searchCache/${createHash('sha1').update(q).digest('hex')}`;
  let hit = await deps.store.get<Cached>(path);
  if (!hit || now - hit.at >= config.searchCacheMs) {
    // 새로 유튜브를 부르는 검색만 사람당 하루 횟수를 센다(유튜브 검색 한도를 한 사람이 다 쓰지 못하게).
    let allowed = false;
    await deps.store.update<{ n: number }>(`searchUsage/${uid}_${dayKey(now)}`, cur => {
      allowed = admin || (cur?.n ?? 0) < config.searchesPerUserPerDay;
      return allowed ? { n: (cur?.n ?? 0) + 1 } : (cur ?? { n: 0 });
    });
    if (!allowed) return { ok: false, code: 'search_limit' };
    try {
      hit = { at: now, items: await deps.fetchSearch(q) };
    } catch (e) {
      if ((e as { code?: string }).code === 'quota') return { ok: false, code: 'search_quota' };
      throw e;
    }
    await deps.store.set(path, hit);
  }
  const items = await Promise.all(
    hit.items.map(async i => {
      const v = await getVideo(deps.store, i.videoId);
      return { ...i, analyzed: v?.status === 'ok', verified: !!v?.verified };
    }),
  );
  return { ok: true, items };
}

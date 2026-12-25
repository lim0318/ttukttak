// 무료 API 로 영상을 찾아 분석해 넣는 일의 판단 부분. 바깥(유튜브, Gemini, 저장소)은 받아 온다.
import { mostlyNoAmount } from '../src/amounts';
import { clampTimes, cleanRecipe, type GeminiFailure, type OembedResult } from '../src/analyze';
import type { Analysis } from '../src/shared/recipe';
import type { Store } from '../src/store';
import { getVideo, newVideo, putVideo, type ChannelImageFetch } from '../src/videos';

export type Meta = { duration: number; views: number; playable: boolean };
export type AutoState = {
  done: Record<string, string>;
  failed: Record<string, number>;
  searched: string[];
  /** 태평양 시간의 하루(무료 한도가 다시 차는 기준) 동안 쓴 것 */
  day: { date: string; seconds: number; searches: number };
};
export type AutoDeps = {
  store: Store;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  search: (query: string) => Promise<string[]>;
  meta: (ids: string[]) => Promise<Record<string, Meta>>;
  oembed: (videoId: string) => Promise<OembedResult>;
  gemini: (videoId: string) => Promise<{ analysis: Analysis }>;
  /** 채널 그림. 같이 담아 두면 목록을 보낼 때 유튜브에 묻지 않는다. */
  image?: ChannelImageFetch;
  save: (state: AutoState) => void;
  log: (line: string) => void;
};
export type Stop = 'limit' | 'day_hours' | 'quota' | 'errors' | 'no_more';

/** 무료 등급은 유튜브 영상이 하루 8시간까지라 조금 남긴다. */
export const DAY_SECONDS = 7.5 * 3600;
/** 검색 한도는 앱 사용자의 검색과 같이 쓴다. */
export const DAY_SEARCHES = 20;
const MIN_SEC = 30;
const MAX_SEC = 1500;
const MIN_VIEWS = 50_000;
const GIVE_UP = 2;

export const emptyState = (): AutoState => ({ done: {}, failed: {}, searched: [], day: { date: '', seconds: 0, searches: 0 } });
const pacificDay = (at: number) => new Date(at - 8 * 3600_000).toISOString().slice(0, 10);

export async function runAuto(deps: AutoDeps, state: AutoState, { first, queries, limit }: { first: string[]; queries: string[]; limit: number }): Promise<{ saved: number; stop: Stop }> {
  const { store, log } = deps;
  const today = pacificDay(deps.now());
  if (state.day.date !== today) state.day = { date: today, seconds: 0, searches: 0 };
  const fresh = (id: string) => !state.done[id] && (state.failed[id] ?? 0) < GIVE_UP;
  let saved = 0;
  let inRow = 0;
  let listed = false;

  const finish = async (stop: Stop) => {
    if (saved) await store.delete('cache/popular');
    deps.save(state);
    return { saved, stop };
  };

  for (;;) {
    // 1) 엑셀 목록을 먼저, 그다음은 검색어 하나씩.
    let found: string[];
    let searched = false;
    if (!listed) {
      listed = true;
      found = first.filter(fresh);
    } else {
      const query = queries.find(q => !state.searched.includes(q));
      if (!query || state.day.searches >= DAY_SEARCHES) return finish('no_more');
      state.day.searches++;
      log(`검색: ${query}`);
      found = (await deps.search(query)).filter(fresh);
      state.searched.push(query);
      searched = true;
    }

    for (let n = 0; n < found.length; n += 50) {
      const group = found.slice(n, n + 50);
      const metas = await deps.meta(group);
      for (const id of group) {
        if (!fresh(id)) continue;
        const meta = metas[id];
        const skip = !meta || !meta.playable ? 'not_public' : meta.duration < MIN_SEC || meta.duration > MAX_SEC ? 'length' : searched && meta.views < MIN_VIEWS ? 'few_views' : '';
        if (skip) {
          state.done[id] = skip;
          continue;
        }
        if (await getVideo(store, id)) {
          state.done[id] = 'exists';
          continue;
        }
        if (saved >= limit) return finish('limit');
        if (state.day.seconds + meta.duration > DAY_SECONDS) return finish('day_hours');

        let analysis: Analysis | undefined;
        for (let attempt = 1; !analysis; attempt++) {
          try {
            analysis = (await deps.gemini(id)).analysis;
          } catch (e) {
            const { code, message } = e as GeminiFailure;
            // 429 는 분당 한도일 수 있어 잠깐 쉬고 다시 한다. 계속이면 오늘 몫이 끝난 것이다.
            if (code === 'quota') {
              if (attempt >= 3) return finish('quota');
              await deps.sleep(65_000);
              continue;
            }
            log(`${id}: 분석 실패 (${String(message).slice(0, 120)})`);
            // 서버가 바쁜 것은 영상 탓이 아니다.
            if (code !== 'busy') state.failed[id] = (state.failed[id] ?? 0) + 1;
            else await deps.sleep(30_000);
            break;
          }
        }
        if (!analysis) {
          if (++inRow >= 5) return finish('errors');
          deps.save(state);
          continue;
        }
        inRow = 0;
        state.day.seconds += meta.duration;

        const recipe = analysis.isCooking ? cleanRecipe(analysis) : undefined;
        const info = recipe ? await deps.oembed(id).catch((): OembedResult => ({ status: 'error' })) : undefined;
        if (!analysis.isCooking) state.done[id] = 'not_cooking';
        else if (!recipe || !info || info.status === 'error') state.failed[id] = (state.failed[id] ?? 0) + 1;
        else if (info.status === 'not_public') state.done[id] = 'not_public';
        else if (mostlyNoAmount(recipe.ingredients)) state.done[id] = 'no_amounts';
        else {
          const now = deps.now();
          const doc = newVideo({
            videoId: id,
            status: 'ok',
            recipe: { ...recipe, durationSec: meta.duration, steps: clampTimes(recipe.steps, meta.duration) },
            title: (info.status === 'ok' && info.title) || recipe.dishName?.trim() || '이름 없는 요리',
            channel: info.status === 'ok' ? info.channel : '',
            noEmbed: info.status === 'no_embed',
            now,
          });
          // 인기 요리에는 확인됨만 나오므로 '레시피 넣기'와 같게 표시한다.
          const channelImage = await deps.image?.(id);
          await putVideo(store, { ...doc, verified: true, views: meta.views, viewsAt: now, ...(channelImage !== undefined && { channelImage, imageAt: now }) });
          state.done[id] = 'ok';
          saved++;
          log(`${saved}. 넣었어요: ${recipe.dishName ?? doc.title} (${id})`);
        }
        deps.save(state);
      }
    }
  }
}

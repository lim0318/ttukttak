import { config } from './config';
import type { Store } from './store';

export type Denied = 'daily_limit' | 'attempt_limit' | 'video_failed_today' | 'budget';
type Counts = { attempts: number; news: number };
type Spend = { krw: number };

// 한국 시간 기준 날짜 키.
const kst = (now: number) => new Date(now + 9 * 3600 * 1000).toISOString();
export const dayKey = (now: number) => kst(now).slice(0, 10);
const monthKey = (now: number) => kst(now).slice(0, 7);

const usagePath = (uid: string, now: number) => `usage/${uid}_${dayKey(now)}`;
const failsPath = (videoId: string, now: number) => `videoFails/${videoId}_${dayKey(now)}`;
const spendDay = (now: number) => `spend/day_${dayKey(now)}`;
const spendMonth = (now: number) => `spend/month_${monthKey(now)}`;

const add = (delta: number) => (cur: Spend | undefined): Spend => ({ krw: Math.max(0, (cur?.krw ?? 0) + delta) });

/** 한도 안이면 어림 비용을 잡아 두고 true. 동시에 여러 요청이 와도 한도를 넘겨 잡지 않는다. */
async function hold(store: Store, path: string, cap: number): Promise<boolean> {
  let held = false;
  await store.update<Spend>(path, cur => {
    held = (cur?.krw ?? 0) + config.reserveKrw <= cap;
    return held ? add(config.reserveKrw)(cur) : (cur ?? { krw: 0 });
  });
  return held;
}

/**
 * 분석을 시작하기 전에 한도를 확인하면서 자리를 잡는다(시도 +1, 새 분석 +1, 지출 어림 +reserveKrw).
 * 확인과 증가가 한 번에 일어나므로 한꺼번에 많은 요청을 보내도 한도를 넘지 못한다.
 */
export async function reserve(
  store: Store,
  { uid, videoId, now, admin }: { uid: string; videoId: string; now: number; admin?: boolean },
): Promise<{ ok: true } | { ok: false; reason: Denied }> {
  const no = (reason: Denied) => ({ ok: false as const, reason });
  const fails = await store.get<{ count: number }>(failsPath(videoId, now));
  // 운영자는 사람당·영상당 횟수 제한을 받지 않는다. 하루·월 지출 한도는 모두에게 같다.
  const failedBefore = !admin && (fails?.count ?? 0) >= config.failsPerVideoPerDay;

  if (!(await hold(store, spendDay(now), config.dailyCapKrw))) return no('budget');
  if (!(await hold(store, spendMonth(now), config.monthlyCapKrw))) {
    await store.update<Spend>(spendDay(now), add(-config.reserveKrw));
    return no('budget');
  }
  let denied: Denied | undefined = failedBefore ? 'video_failed_today' : undefined;
  if (!denied && !admin) {
    await store.update<Counts>(usagePath(uid, now), cur => {
      denied = undefined;
      const attempts = cur?.attempts ?? 0;
      const news = cur?.news ?? 0;
      if (attempts >= config.attemptsPerUserPerDay) denied = 'attempt_limit';
      else if (news >= config.newPerUserPerDay) denied = 'daily_limit';
      return denied ? { attempts, news } : { attempts: attempts + 1, news: news + 1 };
    });
  }
  if (denied) {
    await releaseBudget(store, now);
    return no(denied);
  }
  return { ok: true };
}

async function releaseBudget(store: Store, now: number) {
  await Promise.all([store.update<Spend>(spendDay(now), add(-config.reserveKrw)), store.update<Spend>(spendMonth(now), add(-config.reserveKrw))]);
}

/** 오늘 새로 가져올 수 있는 영상 수. */
export async function newsLeft(store: Store, { uid, now }: { uid: string; now: number }): Promise<number> {
  const used = await store.get<Counts>(usagePath(uid, now));
  return Math.max(0, config.newPerUserPerDay - (used?.news ?? 0));
}

/** 새 분석 한 자리만 돌려준다(분석이 저장되지 않았을 때). 시도 횟수는 그대로 둔다. */
export async function refundNews(store: Store, { uid, now }: { uid: string; now: number }) {
  await store.update<Counts>(usagePath(uid, now), cur => ({ attempts: cur?.attempts ?? 0, news: Math.max(0, (cur?.news ?? 0) - 1) }));
}

/** Gemini 를 부르지 않고 끝났을 때: 시도, 자리, 잡아 둔 비용을 모두 돌려준다. */
export async function cancelReservation(store: Store, { uid, now }: { uid: string; now: number }) {
  await store.update<Counts>(usagePath(uid, now), cur => ({
    attempts: Math.max(0, (cur?.attempts ?? 0) - 1),
    news: Math.max(0, (cur?.news ?? 0) - 1),
  }));
  await releaseBudget(store, now);
}

export async function recordFailure(store: Store, { videoId, now }: { videoId: string; now: number }) {
  await store.update<{ count: number }>(failsPath(videoId, now), cur => ({ count: (cur?.count ?? 0) + 1 }));
}

/** 잡아 둔 어림 비용을 토큰으로 계산한 실제 어림 비용으로 바꾼다. 돌려주는 값은 이번 호출의 어림 비용(원). */
export async function settle(
  store: Store,
  { now, inputTokens, outputTokens }: { now: number; inputTokens: number; outputTokens: number },
): Promise<number> {
  const krw =
    (inputTokens / 1_000_000) * config.price.inputPerMTokKrw + (outputTokens / 1_000_000) * config.price.outputPerMTokKrw;
  const delta = krw - config.reserveKrw;
  await Promise.all([store.update<Spend>(spendDay(now), add(delta)), store.update<Spend>(spendMonth(now), add(delta))]);
  return krw;
}

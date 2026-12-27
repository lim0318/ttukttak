import { getApp } from '@react-native-firebase/app';
import { getAuth } from '@react-native-firebase/auth';
import { initializeAppCheck, ReactNativeFirebaseAppCheckProvider } from '@react-native-firebase/app-check';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';

export type Stats = { ratingSum: number; ratingCount: number; verified?: boolean };
export type AnalyzePayload =
  | { ok: true; fromCache: boolean; stats?: Stats; recipe: Record<string, unknown> }
  | { ok: false; code: string };

// 직접 설치한 APK 는 Play Integrity 를 통과하지 못해 콘솔에 등록한 디버그 토큰을 쓴다.
let ready: Promise<unknown> | undefined;
async function setUpAppCheck() {
  const provider = new ReactNativeFirebaseAppCheckProvider();
  const debugToken = process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
  provider.configure({
    android: { provider: debugToken ? 'debug' : 'playIntegrity', debugToken },
    apple: { provider: debugToken ? 'debug' : 'appAttestWithDeviceCheckFallback', debugToken },
  });
  await initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: true });
}
function appCheck() {
  // 실패하면 다음 호출에서 다시 시도한다.
  ready ??= setUpAppCheck().catch(e => {
    ready = undefined;
    throw e;
  });
  return ready;
}

async function ready_() {
  await appCheck();
  // 구글로 로그인한 계정으로만 서버를 부른다. 로그인 화면은 앱 시작 때 따로 나온다.
  if (!getAuth(getApp()).currentUser) throw Object.assign(new Error('signed out'), { code: 'auth/signed-out' });
  return getFunctions(getApp(), 'asia-northeast3');
}

/** 서버에 영상 한 개를 가져와 달라고 부탁한다. 저장된 영상이면 바로 돌아온다. */
export async function callAnalyze(videoId: string, cachedOnly?: boolean): Promise<AnalyzePayload> {
  const fn = httpsCallable<{ videoId: string; cachedOnly?: boolean }, AnalyzePayload>(await ready_(), 'analyze', { timeout: 300_000 });
  return (await fn({ videoId, ...(cachedOnly && { cachedOnly }) })).data;
}

export type SearchItem = { videoId: string; title: string; channel: string; thumb: string; analyzed: boolean; verified?: boolean };
export type SearchPayload = { ok: true; items: SearchItem[]; left?: number } | { ok: false; code: string };

/** 유튜브에서 요리 영상을 찾는다. 이미 서버에 있는 영상은 analyzed 가 true 다. */
export async function callSearch(query: string): Promise<SearchPayload> {
  const fn = httpsCallable<{ query: string }, SearchPayload>(await ready_(), 'search', { timeout: 30_000 });
  return (await fn({ query })).data;
}

/** 레시피가 이상하다고 알린다. */
export async function callReport(videoId: string, reason: string): Promise<{ ok: boolean; code?: string }> {
  const fn = httpsCallable<{ videoId: string; reason: string }, { ok: boolean; code?: string }>(await ready_(), 'report', {
    timeout: 30_000,
  });
  return (await fn({ videoId, reason })).data;
}

export type PopularItem = { videoId: string; title: string; channel: string; channelImage?: string; ratingAvg: number; ratingCount: number; saves: number; verified?: boolean; category?: string; cuisine?: string; views?: number };

export type PopularSort = 'popular' | 'rating' | 'week' | 'month' | 'views';
export type PopularQuery = { sort?: PopularSort; category?: string; cuisine?: string; rated4?: boolean; verified?: boolean; query?: string; offset?: number };
export type PopularReply = { ok: boolean; items?: PopularItem[]; total?: number; next?: number | null; cuisines?: string[] };

/** 인기 요리 20개. 거르기와 순서는 서버가 한다. */
export async function callPopular(query: PopularQuery): Promise<PopularReply> {
  const fn = httpsCallable<PopularQuery, PopularReply>(await ready_(), 'popular', { timeout: 30_000 });
  return (await fn(query)).data;
}

/** 영상들의 전체 평점과 평가한 사람 수. 평가가 없는 영상은 빠진다. */
export type RatingsReply = { ok: boolean; items?: Record<string, { avg: number; count: number }>; images?: Record<string, string> };

export async function callRatings(videoIds: string[]): Promise<RatingsReply> {
  const fn = httpsCallable<{ videoIds: string[] }, RatingsReply>(await ready_(), 'ratings', { timeout: 30_000 });
  return (await fn({ videoIds })).data;
}

/** 영상을 내 레시피에 담았거나 뺐다고 알린다. */
export async function callSaved(videoId: string, saved: boolean): Promise<{ ok: boolean; code?: string }> {
  const fn = httpsCallable<{ videoId: string; saved: boolean }, { ok: boolean; code?: string }>(await ready_(), 'save', { timeout: 30_000 });
  return (await fn({ videoId, saved })).data;
}

/** 별점(1~5)을 남긴다. */
export async function callRate(videoId: string, stars: number): Promise<{ ok: boolean; code?: string }> {
  const fn = httpsCallable<{ videoId: string; stars: number }, { ok: boolean; code?: string }>(await ready_(), 'rate', { timeout: 30_000 });
  return (await fn({ videoId, stars })).data;
}

/** 공개 후기와 프로필. action 으로 무엇을 할지 고른다. */
export async function callReviews<T extends { ok: boolean; code?: string }>(data: { action: string } & Record<string, unknown>): Promise<T> {
  const fn = httpsCallable<Record<string, unknown>, T>(await ready_(), 'reviews', { timeout: 30_000 });
  return (await fn(data)).data;
}

/** 계정과 서버에 남긴 것을 모두 지운다. */
export async function callDeleteAccount(): Promise<{ ok: boolean }> {
  const fn = httpsCallable<object, { ok: boolean }>(await ready_(), 'deleteAccount', { timeout: 120_000 });
  return (await fn({})).data;
}

/** 운영 기능. 운영자 계정이 아니면 서버가 forbidden 을 돌려준다. */
export async function callAdmin(action: string, params: Record<string, unknown> = {}): Promise<{ ok: boolean; code?: string; admin?: boolean; uid?: string; result?: unknown }> {
  const fn = httpsCallable<Record<string, unknown>, { ok: boolean; code?: string; admin?: boolean; uid?: string; result?: unknown }>(await ready_(), 'admin', { timeout: 60_000 });
  return (await fn({ action, ...params })).data;
}

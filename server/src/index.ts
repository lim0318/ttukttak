import type { Recipe } from '../../app/src/shared/recipe';
import { AnalyzeError, analyzeVideo } from './gemini';

export type Env = {
  GEMINI_API_KEY: string;
  APP_TOKEN: string;
  GEMINI_MODEL: string;
  DAILY_LIMIT: string;
  USAGE: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl: number }): Promise<void>;
  };
};
type Deps = { fetch: typeof fetch; analyze: typeof analyzeVideo };

const error = (status: number, code: string) => Response.json({ error: code }, { status });

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/analyze') return error(404, 'bad_request');
  if (!env.APP_TOKEN || request.headers.get('x-app-token') !== env.APP_TOKEN) return error(401, 'unauthorized');
  const body = (await request.json().catch(() => null)) as { videoId?: unknown } | null;
  const videoId = body?.videoId;
  if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return error(400, 'bad_request');

  // 앱이 제한 시간을 넘겨 다시 요청해도 같은 분석에 한도를 또 쓰지 않는다.
  const cached = await env.USAGE.get(`recipe:${videoId}`);
  if (cached) return Response.json(JSON.parse(cached));

  const day = new Date().toISOString().slice(0, 10);
  const used = Number((await env.USAGE.get(day)) ?? 0);
  if (used >= Number(env.DAILY_LIMIT)) return error(429, 'daily_limit');

  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  const info = await deps.fetch(`https://www.youtube.com/oembed?url=${watch}&format=json`);
  if ([401, 403, 404].includes(info.status)) return error(404, 'not_public');
  if (!info.ok) return error(502, 'analysis_failed');
  const { title, author_name } = (await info.json()) as { title: string; author_name: string };

  // 실패한 호출도 Gemini 한도를 쓰므로 부르기 전에 센다.
  await env.USAGE.put(day, String(used + 1), { expirationTtl: 172_800 });
  try {
    const { isCooking, ...analysis } = await deps.analyze(videoId, env);
    if (!isCooking) return error(422, 'not_cooking');
    const recipe: Recipe = { ...analysis, videoId, title, channel: author_name, createdAt: Date.now() };
    await env.USAGE.put(`recipe:${videoId}`, JSON.stringify(recipe), { expirationTtl: 604_800 });
    return Response.json(recipe);
  } catch (e) {
    if (e instanceof AnalyzeError && e.code === 'quota') return error(429, 'quota');
    if (e instanceof AnalyzeError && e.code === 'busy') return error(503, 'busy');
    console.error(e);
    return error(502, 'analysis_failed');
  }
}

export default {
  fetch: (request: Request, env: Env) =>
    handle(request, env, { fetch: (input, init) => fetch(input, init), analyze: analyzeVideo }),
};

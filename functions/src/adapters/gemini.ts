import type { Deps } from '../analyze';
import { CATEGORIES, CUISINES } from '../shared/category';
import { PROMPT } from '../shared/prompt';
import { withSeconds } from '../clock';
import { validateAnalysis } from '../shared/recipe';

export class GeminiError extends Error {
  constructor(
    public code: 'bad_output' | 'quota' | 'busy' | 'upstream',
    detail = '',
    /** 실패하기 전까지 이미 쓴 토큰. 실패해도 비용은 든다. */
    public inputTokens = 0,
    public outputTokens = 0,
  ) {
    super(`${code} ${detail}`.trim());
  }
}

const TIMEOUT_MS = 240_000;

const RETRY_WITHIN_MS = 100_000;

const text = { type: 'STRING' };
// 시간은 "분:초" 문자열로 받는다. 초 단위 숫자로 받으면 5분이 넘는 영상에서 눈금이 1.6배쯤 늘어난다(2026-12-19 시험).
export const SCHEMA = {
  type: 'OBJECT',
  properties: {
    isCooking: { type: 'BOOLEAN' },
    duration: text,
    dishName: text,
    servings: text,
    category: { type: 'STRING', format: 'enum', enum: [...CATEGORIES] },
    cuisine: { type: 'STRING', format: 'enum', enum: [...CUISINES] },
    ingredients: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { dish: text, name: text, amount: text }, required: ['name'], propertyOrdering: ['dish', 'name', 'amount'] },
    },
    steps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          dish: text,
          text,
          details: { type: 'ARRAY', items: text },
          ingredients: { type: 'ARRAY', items: text },
          start: text,
          end: text,
          tip: text,
        },
        required: ['text', 'details', 'ingredients', 'start', 'end'],
        propertyOrdering: ['dish', 'text', 'details', 'ingredients', 'start', 'end', 'tip'],
      },
    },
  },
  required: ['isCooking', 'duration', 'ingredients', 'steps'],
  propertyOrdering: ['isCooking', 'duration', 'dishName', 'servings', 'category', 'cuisine', 'ingredients', 'steps'],
};

type Reply = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

export const geminiRest =
  (env: { apiKey: string; model: string }, fetchFn: typeof fetch = fetch): Deps['gemini'] =>
  async videoId => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.model}:generateContent`;
    const init: RequestInit = {
      method: 'POST',
      headers: { 'x-goog-api-key': env.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: PROMPT },
              { fileData: { mimeType: 'video/mp4', fileUri: `https://www.youtube.com/watch?v=${videoId}` } },
            ],
          },
        ],
        // 해상도는 기본값을 쓴다. 낮은 해상도(MEDIA_RESOLUTION_LOW)로 읽었더니 단계 시간이 어긋난 레시피가 늘었다(2026-12-19).
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    };

    let inputTokens = 0;
    let outputTokens = 0;
    let reason = '';
    const started = Date.now();
    for (let attempt = 0; attempt < 2; attempt++) {
      // 첫 호출이 이미 오래 걸렸으면 앱의 제한 시간을 넘기므로 다시 부르지 않는다.
      if (attempt > 0 && Date.now() - started > RETRY_WITHIN_MS) break;
      const res = await fetchFn(url, init);
      if (!res.ok) {
        const code = res.status === 429 ? 'quota' : res.status === 503 ? 'busy' : 'upstream';
        throw new GeminiError(code, `${res.status} ${(await res.text()).slice(0, 300)}`, inputTokens, outputTokens);
      }
      const body = (await res.json()) as Reply;
      const u = body.usageMetadata;
      inputTokens += u?.promptTokenCount ?? 0;
      outputTokens += (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0);
      try {
        const out = (body.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('');
        const result = validateAnalysis(withSeconds(JSON.parse(out)));
        if (result.ok) return { analysis: result.value, inputTokens, outputTokens };
        reason = result.reason;
      } catch {
        reason = 'not json';
      }
    }
    throw new GeminiError('bad_output', reason, inputTokens, outputTokens);
  };

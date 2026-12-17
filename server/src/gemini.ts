import { validateAnalysis, type Analysis } from '../../app/src/shared/recipe';
import { PROMPT, SCHEMA } from './prompt';

export type GeminiEnv = { GEMINI_API_KEY: string; GEMINI_MODEL: string };

export class AnalyzeError extends Error {
  constructor(public code: 'bad_output' | 'quota' | 'busy' | 'upstream', detail = '') {
    super(`${code} ${detail}`.trim());
  }
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

const RETRY_WITHIN_MS = 100_000;

type Interaction = { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };

function outputText(body: Interaction): string {
  return (body.steps ?? [])
    .filter(s => s.type === 'model_output')
    .flatMap(s => s.content ?? [])
    .map(c => c.text ?? '')
    .join('');
}

export async function analyzeVideo(videoId: string, env: GeminiEnv, fetchFn: typeof fetch = fetch): Promise<Analysis> {
  const request: RequestInit = {
    method: 'POST',
    headers: {
      'x-goog-api-key': env.GEMINI_API_KEY,
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model: env.GEMINI_MODEL,
      input: [
        { type: 'text', text: PROMPT },
        { type: 'video', uri: `https://www.youtube.com/watch?v=${videoId}` },
      ],
      response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
    }),
  };

  let reason = '';
  const started = Date.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    // 첫 호출이 이미 오래 걸렸으면 앱의 제한 시간을 넘기므로 다시 부르지 않는다.
    if (attempt > 0 && Date.now() - started > RETRY_WITHIN_MS) break;
    const response = await fetchFn(ENDPOINT, request);
    if (!response.ok) {
      const code = response.status === 429 ? 'quota' : response.status === 503 ? 'busy' : 'upstream';
      throw new AnalyzeError(code, `${response.status} ${(await response.text()).slice(0, 500)}`);
    }
    try {
      const result = validateAnalysis(JSON.parse(outputText((await response.json()) as Interaction)));
      if (result.ok) return result.value;
      reason = result.reason;
    } catch {
      reason = 'not json';
    }
  }
  throw new AnalyzeError('bad_output', reason);
}

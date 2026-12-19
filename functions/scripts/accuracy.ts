// 같은 영상을 분석 설정 여러 가지로 돌려서 단계 시간이 말이 되는지 나란히 비교한다.
// 사용: GEMINI_API_KEY=... npx tsx scripts/accuracy.ts [--variants production,seconds,initial,production-low] [--out 파일.json] <videoId> [videoId...]
// 비용이 든다(영상 하나, 설정 하나당 수십 원). 분석 규칙·출력 형식·해상도를 바꾸기 전에 꼭 돌려 본다.
import { writeFileSync } from 'node:fs';
import { config } from '../src/config';
import { CATEGORIES, CUISINES } from '../src/shared/category';
import { PROMPT } from '../src/shared/prompt';
import { validateAnalysis, type Analysis } from '../src/shared/recipe';
import { SCHEMA } from '../src/adapters/gemini';
import { withSeconds } from '../src/clock';
import { INITIAL_PROMPT } from './initial-prompt';
import { SECONDS_PROMPT } from './seconds-prompt';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('GEMINI_API_KEY 를 환경 변수로 넣어 주세요.');

const args = process.argv.slice(2);
const take = (flag: string) => {
  const i = args.indexOf(flag);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const variantNames = (take('--variants') ?? 'production,seconds').split(',');
const outFile = take('--out');
const model = take('--model') ?? config.model;
const ids = args;
if (ids.length === 0) throw new Error('영상 ID 를 하나 이상 주세요.');

const text = { type: 'STRING' };
const seconds = { type: 'INTEGER' };
const step = (withOrdering: boolean) => ({
  type: 'OBJECT',
  properties: { dish: text, text, details: { type: 'ARRAY', items: text }, ingredients: { type: 'ARRAY', items: text }, startSec: seconds, endSec: seconds, tip: text },
  required: ['text', 'details', 'ingredients', 'startSec', 'endSec'],
  ...(withOrdering && { propertyOrdering: ['dish', 'text', 'details', 'ingredients', 'startSec', 'endSec', 'tip'] }),
});
const ingredient = (withOrdering: boolean) => ({
  type: 'OBJECT',
  properties: { dish: text, name: text, amount: text },
  required: ['name'],
  ...(withOrdering && { propertyOrdering: ['dish', 'name', 'amount'] }),
});
// 처음 만들었을 때: 요리 이름·나라 분류가 없고 속성 순서 지정도 없다.
const initialSchema = {
  type: 'OBJECT',
  properties: {
    isCooking: { type: 'BOOLEAN' },
    durationSec: seconds,
    servings: text,
    category: { type: 'STRING', format: 'enum', enum: [...CATEGORIES] },
    ingredients: { type: 'ARRAY', items: ingredient(false) },
    steps: { type: 'ARRAY', items: step(false) },
  },
  required: ['isCooking', 'durationSec', 'ingredients', 'steps'],
};
const currentSchema = {
  type: 'OBJECT',
  properties: {
    isCooking: { type: 'BOOLEAN' },
    durationSec: seconds,
    dishName: text,
    servings: text,
    category: { type: 'STRING', format: 'enum', enum: [...CATEGORIES] },
    cuisine: { type: 'STRING', format: 'enum', enum: [...CUISINES] },
    ingredients: { type: 'ARRAY', items: ingredient(true) },
    steps: { type: 'ARRAY', items: step(true) },
  },
  required: ['isCooking', 'durationSec', 'ingredients', 'steps'],
  propertyOrdering: ['isCooking', 'durationSec', 'dishName', 'servings', 'category', 'cuisine', 'ingredients', 'steps'],
};

type Variant = { prompt: string; schema: object; low?: boolean; post?: (raw: any) => any };
const VARIANTS: Record<string, Variant> = {
  // 지금 서버가 쓰는 설정 그대로("분:초" 문자열).
  production: { prompt: PROMPT, schema: SCHEMA, post: withSeconds },
  // 처음 만들었을 때: 초 숫자, 요리 이름·나라 분류 없음, 속성 순서 지정 없음.
  initial: { prompt: INITIAL_PROMPT, schema: initialSchema },
  // 시간을 초 숫자로 받던 때(2026-12-19 이전).
  seconds: { prompt: SECONDS_PROMPT, schema: currentSchema },
  'production-low': { prompt: PROMPT, schema: SCHEMA, post: withSeconds, low: true },
};

async function realLength(id: string): Promise<number | undefined> {
  const html = await (await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
  const ms = /"approxDurationMs":"(\d+)"/.exec(html)?.[1];
  return ms ? Math.round(Number(ms) / 1000) : undefined;
}

async function run(id: string, v: Variant) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'x-goog-api-key': key!, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: v.prompt }, { fileData: { mimeType: 'video/mp4', fileUri: `https://www.youtube.com/watch?v=${id}` } }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: v.schema, ...(v.low && { mediaResolution: 'MEDIA_RESOLUTION_LOW' }) },
    }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: Record<string, number> };
  const out = (body.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('');
  const u = body.usageMetadata ?? {};
  const krw =
    ((u.promptTokenCount ?? 0) / 1e6) * config.price.inputPerMTokKrw +
    (((u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)) / 1e6) * config.price.outputPerMTokKrw;
  const parsed = JSON.parse(out);
  const checked = validateAnalysis(v.post ? v.post(parsed) : parsed);
  return { analysis: checked.ok ? checked.value : undefined, invalid: checked.ok ? undefined : checked.reason, krw };
}

function judge(a: Analysis, real: number | undefined) {
  const s = a.steps;
  let past = 0, short = 0, overlap = 0, back = 0;
  s.forEach((st, i) => {
    if (real && st.endSec > real + 1) past++;
    if (st.endSec - st.startSec < 5) short++;
    if (i > 0) {
      if (st.startSec < s[i - 1].startSec) back++;
      else if (st.startSec < s[i - 1].endSec - 1) overlap++;
    }
  });
  const lastEnd = s.length ? s[s.length - 1].endSec : 0;
  return { steps: s.length, claimed: a.durationSec, real, ratio: real ? +(a.durationSec / real).toFixed(2) : undefined, lastEnd, past, short, overlap, back };
}

async function main() {
  const all: unknown[] = [];
  for (const id of ids) {
    const real = await realLength(id);
    console.log(`\n=== ${id} (실제 ${real ?? '?'}초) ===`);
    for (const name of variantNames) {
      const v = VARIANTS[name];
      if (!v) throw new Error(`모르는 설정: ${name}`);
      try {
        const r = await run(id, v);
        if (!r.analysis) {
          console.log(`[${name}] 모양이 맞지 않음: ${r.invalid} (${r.krw.toFixed(0)}원)`);
          all.push({ id, name, invalid: r.invalid, krw: r.krw });
          continue;
        }
        const j = judge(r.analysis, real);
        console.log(`[${name}] 단계 ${j.steps} · 말한 길이 ${j.claimed}초(${j.ratio ?? '?'}배) · 마지막 끝 ${j.lastEnd} · 길이 초과 ${j.past} · 5초 미만 ${j.short} · 겹침 ${j.overlap} · 역순 ${j.back} · ${r.krw.toFixed(0)}원`);
        console.log('   ' + r.analysis.steps.map(st => `${st.startSec}-${st.endSec}`).join('  '));
        all.push({ id, name, ...j, krw: r.krw, steps: r.analysis.steps.map(st => ({ startSec: st.startSec, endSec: st.endSec, text: st.text })) });
      } catch (e) {
        console.log(`[${name}] 실패: ${String(e).slice(0, 200)}`);
      }
    }
  }
  if (outFile) writeFileSync(outFile, JSON.stringify(all, null, 2));
}

main();

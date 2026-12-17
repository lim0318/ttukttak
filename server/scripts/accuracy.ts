// 사용: npx tsx scripts/accuracy.ts <youtube url>...  (모델 변경: GEMINI_MODEL 환경 변수)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseVideoId } from '../../app/src/shared/youtube';
import { analyzeVideo } from '../src/gemini';

const vars = readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8');
const key = /^GEMINI_API_KEY=(.+)$/m.exec(vars)?.[1].trim();
if (!key) throw new Error('server/.dev.vars 에 GEMINI_API_KEY 가 없습니다');
const model = process.env.GEMINI_MODEL ?? 'gemini-3.8-flash';
const out = new URL('../accuracy-out/', import.meta.url);
mkdirSync(out, { recursive: true });

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

for (const url of process.argv.slice(2)) {
  const id = parseVideoId(url);
  if (!id) {
    console.log('유튜브 링크가 아님:', url);
    continue;
  }
  const started = Date.now();
  try {
    // 실패 원인을 볼 수 있게 원본 응답을 남긴다
    let calls = 0;
    const record: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      writeFileSync(new URL(`${id}.${model}.raw${++calls}.json`, out), await response.clone().text());
      return response;
    };
    const a = await analyzeVideo(id, { GEMINI_API_KEY: key, GEMINI_MODEL: model }, record);
    const took = Math.round((Date.now() - started) / 1000);
    const lines = [
      `# ${id} (${model}, 분석 ${took}초, 영상 ${clock(a.durationSec)}, 요리 영상: ${a.isCooking ? '예' : '아니오'})`,
      '',
      '## 재료',
      ...a.ingredients.map(i => `- ${i.name} ${i.amount ?? '(영상에 안 나옴)'}`),
      '',
      '## 단계',
      ...a.steps.map(
        (s, n) =>
          `${n + 1}. [${clock(s.startSec)}](https://youtu.be/${id}?t=${s.startSec}) ~ ${clock(s.endSec)} (${s.endSec - s.startSec}초) ${s.text}` +
          [...(s.details ?? []), ...(s.tip ? [`팁: ${s.tip}`] : [])].map(d => `\n   - ${d}`).join(''),
      ),
      '',
    ];
    writeFileSync(new URL(`${id}.${model}.md`, out), lines.join('\n'));
    console.log(`${id}: 단계 ${a.steps.length}개, 재료 ${a.ingredients.length}개, ${took}초`);
  } catch (e) {
    console.log(`${id}: 실패 - ${(e as Error).message}`);
  }
}

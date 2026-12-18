// 실제 영상으로 토큰과 어림 비용을 잰다. 사용: GEMINI_API_KEY=... npx tsx scripts/cost-probe.ts <videoId> [videoId...]
import { geminiRest } from '../src/adapters/gemini';
import { config } from '../src/config';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('GEMINI_API_KEY 를 환경 변수로 넣어 주세요.');
const ids = process.argv.slice(2);
if (ids.length === 0) throw new Error('영상 ID 를 하나 이상 주세요.');

const run = geminiRest({ apiKey: key, model: config.model });
async function main() {
let total = 0;
for (const id of ids) {
  const started = Date.now();
  const out = await run(id);
  const krw =
    (out.inputTokens / 1e6) * config.price.inputPerMTokKrw + (out.outputTokens / 1e6) * config.price.outputPerMTokKrw;
  total += krw;
  console.log(
    `${id}: 입력 ${out.inputTokens} 출력 ${out.outputTokens} 토큰, 어림 ${krw.toFixed(1)}원, 요리 영상 ${out.analysis.isCooking}, 단계 ${out.analysis.steps.length}개, ${((Date.now() - started) / 1000).toFixed(0)}초`,
  );
}
console.log(`평균 어림 비용: ${(total / ids.length).toFixed(1)}원 (월 한도 ${config.monthlyCapKrw}원이면 약 ${Math.floor(config.monthlyCapKrw / (total / ids.length))}개)`);
}

main().catch(e => {
  console.error(String(e).slice(0, 300), (e as { inputTokens?: number }).inputTokens ?? '');
  process.exit(1);
});

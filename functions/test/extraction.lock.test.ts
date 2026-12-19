import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SCHEMA } from '../src/adapters/gemini';
import { config } from '../src/config';
import { PROMPT } from '../src/shared/prompt';

// 영상에서 레시피를 뽑는 설정(분석 규칙, 출력 형식, 모델)을 잠가 둔다.
// 이 테스트가 실패하면 설정이 바뀐 것이다. 같은 영상으로 정확도를 다시 재 보고(아래 명령) 나서 HASH 를 새 값으로 바꾼다.
//   GEMINI_API_KEY=... npx tsx scripts/accuracy.ts --variants production,seconds <영상 ID들>
// 확인할 것: "말한 길이"가 실제 길이와 같은지(1배), 길이 초과·겹침·역순이 0인지, 5분이 넘는 영상을 꼭 하나 이상 넣을 것.
// 2026-12-19: 시간을 초 숫자로 받으면 5분이 넘는 영상에서 눈금이 1.6배 늘어났다. "분:초" 문자열로 받아 고쳤다.
const HASH = '2fc0f56a325f';

describe('extraction settings', () => {
  it('did not change without an accuracy check', () => {
    const now = createHash('sha1').update(JSON.stringify({ PROMPT, SCHEMA, model: config.model })).digest('hex').slice(0, 12);
    expect(now).toBe(HASH);
  });
  it('asks for times as minutes:seconds strings', () => {
    expect(PROMPT).toContain('"분:초"');
    const step = (SCHEMA.properties.steps.items as { properties: Record<string, { type: string }> }).properties;
    expect([step.start.type, step.end.type, SCHEMA.properties.duration.type]).toEqual(['STRING', 'STRING', 'STRING']);
  });
});

// 운영자가 확인·수정한 레시피를 모은 자료(운영 화면 현황의 "교정 자료 복사"로 받은 JSON 파일)로 분석이 얼마나 맞았는지 통계를 낸다.
// 사용: npx tsx scripts/corrections.ts 파일.json
import { readFileSync } from 'node:fs';
import type { Correction } from '../src/admin';

const file = process.argv[2];
if (!file) throw new Error('JSON 파일 경로를 주세요.');
const all = JSON.parse(readFileSync(file, 'utf8')) as Correction[];
const verified = all.filter(c => c.verifiedAt !== undefined);
const edited = all.filter(c => c.editCount > 0);

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sizeChanged: string[] = [];
const startErr: number[] = [];
const endErr: number[] = [];
const textChanged: number[] = [];
const ingChanged: number[] = [];
const names = new Map<string, number>();

for (const c of edited) {
  const o = c.original;
  const f = c.final;
  if (o.steps.length !== f.steps.length) sizeChanged.push(`${c.title}: 단계 ${o.steps.length} → ${f.steps.length}`);
  else {
    f.steps.forEach((s, n) => {
      startErr.push(Math.abs(s.startSec - o.steps[n].startSec));
      endErr.push(Math.abs(s.endSec - o.steps[n].endSec));
    });
    textChanged.push(f.steps.filter((s, n) => s.text !== o.steps[n].text).length / Math.max(1, f.steps.length));
  }
  const before = new Map(o.ingredients.map(i => [i.name, i.amount ?? '']));
  let changed = 0;
  for (const i of f.ingredients) {
    if (!before.has(i.name)) { changed++; names.set(i.name, (names.get(i.name) ?? 0) + 1); }
    else if (before.get(i.name) !== (i.amount ?? '')) changed++;
  }
  changed += [...before.keys()].filter(n => !f.ingredients.some(i => i.name === n)).length;
  ingChanged.push(changed);
}

console.log(`교정 자료 ${all.length}개 · 확인됨 ${verified.length}개 · 고친 것 ${edited.length}개 · 그대로 확인 ${verified.filter(c => c.editCount === 0).length}개`);
if (all.length) console.log(`그대로 맞았던 비율: ${Math.round((verified.filter(c => c.editCount === 0).length / Math.max(1, verified.length)) * 100)}%`);
if (startErr.length) console.log(`단계 시간 어긋남(고친 것 중, 단계 수 같을 때): 시작 평균 ${mean(startErr).toFixed(1)}초, 끝 평균 ${mean(endErr).toFixed(1)}초, 글을 고친 단계 비율 평균 ${(mean(textChanged) * 100).toFixed(0)}%`);
if (sizeChanged.length) console.log('단계 수가 바뀐 것:\n  ' + sizeChanged.join('\n  '));
if (ingChanged.length) console.log(`재료를 고친 개수 평균 ${mean(ingChanged).toFixed(1)}개`);
const common = [...names].sort((a, b) => b[1] - a[1]).slice(0, 15);
if (common.length) console.log('운영자가 새로 넣은 재료 이름: ' + common.map(([n, k]) => `${n}(${k})`).join(', '));
const byPrompt = new Map<string, { n: number; edited: number }>();
for (const c of all) {
  const g = byPrompt.get(c.promptVersion) ?? { n: 0, edited: 0 };
  g.n++;
  if (c.editCount > 0) g.edited++;
  byPrompt.set(c.promptVersion, g);
}
console.log('분석 규칙 버전별(고친 비율): ' + [...byPrompt].map(([v, g]) => `${v} ${g.edited}/${g.n}`).join(' · '));

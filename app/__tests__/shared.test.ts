import { parseVideoId } from '../src/shared/youtube';
import { validateAnalysis } from '../src/shared/recipe';

const ID = 'dQw4w9WgXcQ';
test.each([
  `https://www.youtube.com/watch?v=${ID}&t=10`, `https://youtu.be/${ID}?si=abc`,
  `https://youtube.com/shorts/${ID}`, `https://m.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/live/${ID}`, `백종원 김치찌개 https://youtu.be/${ID} 보세요`,
])('parse %s', s => expect(parseVideoId(s)).toBe(ID));
test.each(['', 'hello', 'https://vimeo.com/1', `https://evil.com/watch?v=${ID}`, 'https://youtu.be/short', `https://youtu.be/${ID}extra`])(
  'reject %s', s => expect(parseVideoId(s)).toBeNull());

const good = { isCooking: true, durationSec: 100, ingredients: [{ name: '양파' }],
  steps: [{ text: '볶으세요', ingredients: ['양파'], startSec: 10, endSec: 20 }] };
const bad = (p: object) => ({ ...good, steps: [{ ...good.steps[0], ...p }] });
test('valid', () => expect(validateAnalysis(good).ok).toBe(true));
test.each([bad({ startSec: '1:12' }), bad({ startSec: -1 }), bad({ startSec: 20, endSec: 20 }),
  bad({ endSec: 20000 }), bad({ text: '' }), bad({ ingredients: undefined }),
  { ...good, ingredients: [{ name: '' }] }, { ...good, steps: [] }, null])(
  'invalid %#', x => expect(validateAnalysis(x).ok).toBe(false));
test('step keeps detail notes', () => {
  const x = bad({ details: ['1cm 두께로 썬다', '물기를 닦아야 기름이 덜 튄다'] });
  expect(validateAnalysis(x).ok).toBe(true);
});
test.each([bad({ details: '한 줄' }), bad({ details: [''] }), bad({ details: [1] })])(
  'invalid details %#', x => expect(validateAnalysis(x).ok).toBe(false));
test('not cooking needs no steps', () =>
  expect(validateAnalysis({ isCooking: false, durationSec: 0, ingredients: [], steps: [] }).ok).toBe(true));

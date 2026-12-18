import { errorMessage } from '../src/flow/messages';
import { validateAnalysis } from '../src/shared/recipe';
import { displayName } from '../src/shared/title';

test('짧은 요리 이름을 쓰고 없으면 영상 제목', () => {
  expect(displayName({ dishName: '목살덮밥', title: '긴 제목' })).toBe('목살덮밥');
  expect(displayName({ dishName: ' ', title: '긴 제목' })).toBe('긴 제목');
  expect(displayName({ title: '긴 제목' })).toBe('긴 제목');
});

test('dishName 은 글이어야 한다', () => {
  const base = { isCooking: false, durationSec: 1, ingredients: [], steps: [] };
  expect(validateAnalysis({ ...base, dishName: '국' }).ok).toBe(true);
  expect(validateAnalysis({ ...base, dishName: 3 }).ok).toBe(false);
});

test.each(['offline', 'timeout', 'quota', 'not_public', 'not_cooking', 'unauthorized', 'busy', 'too_long', 'daily_limit', 'attempt_limit', 'video_failed_today', 'budget', 'other'])(
  '%s 안내에 딱딱한 말이 없다',
  code => expect(errorMessage(code)).not.toMatch(/AI|분석|생성|추출|App Check/),
);

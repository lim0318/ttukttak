import { canRetry, errorMessage } from '../src/flow/messages';

test('"내일 다시 해 주세요."는 둘째 줄에 둔다', () => {
  for (const code of ['daily_limit', 'attempt_limit', 'video_failed_today']) {
    expect(errorMessage(code)).toMatch(/\.\n내일 다시 해 주세요\.$/);
  }
});

test('다시 눌러도 안 되는 실패는 다시 시도할 수 없다', () => {
  for (const code of ['daily_limit', 'attempt_limit', 'video_failed_today', 'quota', 'budget', 'not_cooking', 'not_public', 'too_long', 'unauthorized']) expect(canRetry(code)).toBe(false);
  for (const code of ['offline', 'timeout', 'busy', 'analysis_failed', undefined]) expect(canRetry(code)).toBe(true);
});

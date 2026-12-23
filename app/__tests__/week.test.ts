import { dayLabel, isPast, planDays, toDay, WEEKDAYS } from '../src/shared/week';

test('이번 주 일요일부터 14일을 돌려준다', () => {
  const sunday = planDays(new Date(2026, 11, 20));
  expect(sunday[0]).toBe('2026-12-20');
  expect(sunday[13]).toBe('2027-01-02');
  expect(planDays(new Date(2026, 11, 23))[0]).toBe('2026-12-20');
});

test('월말을 넘겨도 14일이고 날짜가 이어진다', () => {
  const days = planDays(new Date(2026, 11, 31));
  expect(days).toHaveLength(14);
  expect(days[0]).toBe('2026-12-27');
  expect(days[13]).toBe('2027-01-09');
});

test('요일 이름과 날짜 글자', () => {
  expect(WEEKDAYS).toEqual(['일', '월', '화', '수', '목', '금', '토']);
  expect(dayLabel('2026-12-22')).toBe('12월 22일 (화)');
  expect(toDay(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('지난 날만 지난 날이다', () => {
  const today = new Date(2026, 11, 20);
  expect(isPast('2026-12-19', today)).toBe(true);
  expect(isPast('2026-12-20', today)).toBe(false);
});

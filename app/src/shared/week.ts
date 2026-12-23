export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

const two = (n: number) => String(n).padStart(2, '0');

/** 폰의 현지 날짜를 YYYY-MM-DD 로 적는다(시간대가 하루를 어긋나게 하지 않도록 toISOString 은 쓰지 않는다). */
export const toDay = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

export const fromDay = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** 이번 주 일요일부터 14일(이번 주와 다음 주) */
export function planDays(today: Date): string[] {
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  return Array.from({ length: 14 }, (_, n) => toDay(new Date(first.getFullYear(), first.getMonth(), first.getDate() + n)));
}

/** '12/22 (화)' */
export function dayLabel(day: string): string {
  const d = fromDay(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

export const isPast = (day: string, today: Date): boolean => day < toDay(today);

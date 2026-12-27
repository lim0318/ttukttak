// 조리 글 속의 시간. "2~3분" 은 짧은 쪽을 쓴다.
const TIME = /(?:(\d+)\s*시간\s*)?(?:(\d+)(?:\s*[~-]\s*\d+)?\s*분(?!량)\s*)?(?:(\d+)(?:\s*[~-]\s*\d+)?\s*초)?/g;
const HOURS_ONLY = /(\d+)(?:\s*[~-]\s*\d+)?\s*(시간|분|초)(?!량)/;

export function findTimes(text: string): number[] {
  // "2~3분" 의 뒤 숫자를 지워 두면 한 가지 규칙으로 읽을 수 있다.
  // "1분 반" 은 1분 30초, "1시간 반" 은 1시간 30분이다. "5분 반죽" 처럼 뒤에 글자가 붙으면 아니다.
  const halved = text.replace(/(\d+)\s*(분|시간)\s*반(?![가-힣])/g, (_, n, unit) => (unit === '분' ? `${n}분 30초` : `${n}시간 30분`));
  const plain = halved.replace(new RegExp(HOURS_ONLY, 'g'), '$1$2');
  return [...plain.matchAll(TIME)]
    .map(([, h, m, s]) => Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0))
    .filter(seconds => seconds > 0);
}

export function clock(seconds: number): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = two(seconds % 60);
  return h ? `${h}:${two(m)}:${s}` : `${m}:${s}`;
}

/** 버튼에 쓰는 말 */
export function spoken(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = seconds % 60;
  return [h && `${h}시간`, m && `${m}분`, s && `${s}초`].filter(Boolean).join(' ');
}

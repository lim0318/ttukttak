// 분량 글의 맨 앞 숫자만 계산한다. 읽지 못하면 원래 글을 그대로 둔다.
const NUMBER = String.raw`(\d+\s*(?:과|와)\s*\d+/\d+|\d+/\d+|\d+(?:\.\d+)?)`;
const AMOUNT = new RegExp(`^\\s*${NUMBER}(?:\\s*[~-]\\s*${NUMBER})?(.*)$`);

function value(text: string): number {
  const mixed = text.match(/^(\d+)\s*(?:과|와)\s*(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const [top, bottom] = text.split('/');
  return bottom ? Number(top) / Number(bottom) : Number(top);
}

const format = (n: number) => String(Math.round(n * 100) / 100);

function parse(amount: string) {
  const found = amount.match(AMOUNT);
  if (!found) return null;
  const [, from, to, rest] = found;
  // "1컵 반" 은 1.5컵이다. 그 밖에 숫자나 "반" 이 더 있으면 틀리게 계산할 수 있어 읽지 않는다.
  const half = !to && rest.match(/^(\s*[^\d\s+()]+)\s*반\s*$/);
  if (half) return { from: value(from) + 0.5, to: undefined, unit: half[1] };
  if (/\d|(^|\s)반(\s|$)/.test(rest)) return null;
  return { from: value(from), to: to ? value(to) : undefined, unit: rest };
}

export function scaleAmount(amount: string | undefined, factor: number): string | undefined {
  if (amount === undefined || factor === 1) return amount;
  const p = parse(amount);
  if (!p) return amount;
  const to = p.to === undefined ? '' : `~${format(p.to * factor)}`;
  return `${format(p.from * factor)}${to}${p.unit}`;
}

export function baseServings(servings?: string): number | null {
  const found = servings?.match(/\d+/);
  return found && Number(found[0]) > 0 ? Number(found[0]) : null;
}

export function addAmounts(amounts: (string | undefined)[]): string {
  const sums = new Map<string, number>();
  const others: string[] = [];
  for (const amount of amounts) {
    if (!amount) continue;
    const p = parse(amount);
    if (p && p.to === undefined) sums.set(p.unit.trim(), (sums.get(p.unit.trim()) ?? 0) + p.from);
    else if (!others.includes(amount)) others.push(amount);
  }
  return [...[...sums].map(([unit, sum]) => format(sum) + unit), ...others].join(' + ');
}

/** 저장해 둔 값은 레시피에 인분 수가 있으면 인분 수, 없으면 배수다. */
export function servingFactor(servings: string | undefined, saved: number | undefined): number {
  if (saved === undefined) return 1;
  const base = baseServings(servings);
  return base ? saved / base : saved;
}

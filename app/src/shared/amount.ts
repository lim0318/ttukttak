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
  // "30개", "500g" 처럼 사람 수가 아닌 표기는 배수로 조절한다.
  const found = servings?.match(/^\s*(?:약\s*)?(\d+)(?:\s*[~-]\s*\d+)?\s*(?:인분|인|명|명분)?\s*(?:분량|기준)?\s*$/);
  return found && Number(found[1]) > 0 ? Number(found[1]) : null;
}

const VAGUE = /^(적당히|적당량|조금|조금씩|약간|취향껏)$/;

export function addAmounts(amounts: (string | undefined)[]): string {
  const given = amounts.filter(Boolean);
  if (given.length === 1) return given[0]!;
  const sums = new Map<string, { from: number; to: number; range: boolean }>();
  const others = new Map<string, number>();
  for (const amount of amounts) {
    if (!amount) continue;
    const p = parse(amount);
    if (p) {
      const unit = p.unit.trim();
      const sum = sums.get(unit) ?? { from: 0, to: 0, range: false };
      sums.set(unit, { from: sum.from + p.from, to: sum.to + (p.to ?? p.from), range: sum.range || p.to !== undefined });
    } else others.set(amount, (others.get(amount) ?? 0) + 1);
  }
  return [
    ...[...sums].map(([unit, s]) => format(s.from) + (s.range ? `~${format(s.to)}` : '') + unit),
    ...[...others].map(([text, count]) => (count > 1 && !VAGUE.test(text) ? `${text} ×${count}` : text)),
  ].join(' + ');
}

/** 저장해 둔 값은 레시피에 인분 수가 있으면 인분 수, 없으면 배수다. */
export function servingFactor(servings: string | undefined, saved: number | undefined): number {
  if (saved === undefined) return 1;
  const base = baseServings(servings);
  return base ? saved / base : saved;
}

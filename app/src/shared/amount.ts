// 분량 글 안의 "수량 + 단위" 를 찾아 계산한다. 그 밖의 말은 그대로 둔다.
const DIGITS = String.raw`\d+\s*(?:과|와)?\s*\d+/\d+|\d+\s*[½⅓⅔¼¾]|\d+/\d+|\d+(?:\.\d+)?|[½⅓⅔¼¾]`;
const UNIT = String.raw`큰술|작은술|티스푼|스푼|숟가락|숟갈|수저|컵|개|모|대|장|쪽|톨|줌|꼬집|봉지|봉|팩|캔|마리|공기|조각|줄기|뿌리|통|송이|알|포기|근|단|바퀴|국자|주걱|인분|덩이|토막|잎|kg|g|ml|cc|L|T|t`;
// "한", "반" 같은 말은 단위가 바로 뒤에 올 때만 수로 읽는다. "반죽" 이나 "세발나물" 은 수가 아니다.
const WORDS: Record<string, number[]> = {
  한두: [1, 2], 두세: [2, 3], 서너: [3, 4], 절반: [0.5], 반: [0.5],
  한: [1], 두: [2], 세: [3], 네: [4], 다섯: [5], 여섯: [6],
};
const WORD = String.raw`(?<![가-힣])(?:절반(?![가-힣])|(?:한두|두세|서너|다섯|여섯|반|한|두|세|네)(?=\s*(?:${UNIT})))`;
const FRACTIONS: Record<string, number> = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4 };

const QUANTITY = new RegExp(
  String.raw`(${DIGITS}|${WORD})(?:\s*[~-]\s*(${DIGITS}))?(\s*(?:${UNIT})(?![A-Za-z]))?(\s*반(?![가-힣]))?`,
  'g',
);
// 길이, 시간, 온도, 비율은 인분과 상관없다.
const FIXED = /^\s*(?:cm|mm|센치|센티|분|초|시간|도|%|퍼센트|등분|번|년|일)/;

function value(text: string): number {
  const glyph = text.match(/^(\d*)\s*([½⅓⅔¼¾])$/);
  if (glyph) return Number(glyph[1]) + FRACTIONS[glyph[2]];
  const mixed = text.match(/^(\d+)\s*(?:과|와|\s)\s*(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const [top, bottom] = text.split('/');
  return bottom ? Number(top) / Number(bottom) : Number(top);
}

const decimal = (n: number, places: number) => String(Math.round(n * 10 ** places) / 10 ** places);

const STEPS: [number, string][] = [[0, ''], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4'], [1, '']];

// g, ml 는 숫자로, 개나 큰술은 부엌에서 잴 수 있는 분수로 쓴다.
function write(n: number, unit: string, range = false): string {
  const name = unit.trim();
  if (name === 'g' || name === 'ml' || name === 'cc') return decimal(n, n < 10 ? 1 : 0) + unit;
  if (name === 'kg' || name === 'L' || range) return decimal(n, 2) + unit;
  let whole = Math.floor(n);
  const [step, label] = STEPS.reduce((best, s) => (Math.abs(n - whole - s[0]) < Math.abs(n - whole - best[0]) ? s : best));
  if (step === 1) whole += 1;
  if (!label) return String(whole || (n > 0 ? '1/4' : 0)) + unit;
  if (!whole) return label + unit;
  if (label === '1/2' && name) return `${whole}${unit} 반`;
  const and = '013678'.includes(String(whole % 10)) ? '과' : '와';
  return `${whole}${and} ${label}${unit}`;
}

type Quantity = { from: number; to?: number; unit: string };

function read(first: string, second?: string, unit = '', half?: string): Quantity {
  const words = WORDS[first];
  const extra = half ? 0.5 : 0;
  const from = (words ? words[0] : value(first)) + extra;
  const to = second ? value(second) + extra : words?.[1] !== undefined ? words[1] + extra : undefined;
  // "한 줌" 을 계산하면 "2줌" 처럼 붙여 쓴다.
  return { from, to, unit: words ? unit.trim() : unit };
}

function scale(text: string, factor: number, only?: RegExp): string {
  return text.replace(QUANTITY, (whole, first, second, unit, half, at: number) => {
    const after = text.slice(at + whole.length);
    if (FIXED.test(unit ? unit + after : after)) return whole;
    if (only && (!unit || !only.test(unit.trim()) || after.startsWith('씩'))) return whole;
    const q = read(first, second, unit, half);
    if (q.to === undefined) return write(q.from * factor, q.unit);
    return `${write(q.from * factor, '', true)}~${write(q.to * factor, q.unit, true)}`;
  });
}

export function scaleAmount(amount: string | undefined, factor: number): string | undefined {
  return amount === undefined || factor === 1 ? amount : scale(amount, factor);
}

/** 조리 설명 속에서는 계량 단위만 바꾼다. 개수는 인분과 상관없는 말일 수 있다. */
export function scaleText(text: string, factor: number): string {
  return factor === 1 ? text : scale(text, factor, /^(큰술|작은술|티스푼|스푼|숟가락|숟갈|컵|g|kg|ml|L|cc)$/);
}

// 더할 수 있는 것은 "수량 + 단위" 뿐인 분량이다.
function parse(amount: string): Quantity | null {
  const found = [...amount.matchAll(QUANTITY)];
  if (found.length !== 1 || found[0].index !== 0) return null;
  const [whole, first, second, unit, half] = found[0];
  const rest = amount.slice(whole.length);
  if (/\d|(^|\s)반(\s|$)/.test(rest)) return null;
  const q = read(first, second, unit, half);
  return { ...q, unit: (q.unit + rest).trim() };
}

// 서로 바꿀 수 있는 단위는 가장 작은 단위로 맞춰 더한다.
const SAME: Record<string, [string, number]> = {
  큰술: ['spoon', 3], 스푼: ['spoon', 3], 숟갈: ['spoon', 3], 숟가락: ['spoon', 3], T: ['spoon', 3],
  작은술: ['spoon', 1], 티스푼: ['spoon', 1], t: ['spoon', 1],
  g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cc: ['ml', 1], L: ['ml', 1000],
};

function total(n: number, unit: string, range: string, units: Set<string>): string {
  // 한 가지 단위만 더했으면 그 단위 그대로 쓴다.
  if (units.size === 1) {
    const only = [...units][0];
    const size = SAME[only]?.[1] ?? 1;
    return range ? `${write(n / size, '', true)}~${write(Number(range) / size, only, true)}` : write(n / size, only);
  }
  const [big, bigName, smallName] = unit === 'spoon' ? [3, '큰술', '큰술'] : unit === 'g' ? [1000, 'kg', 'g'] : [1000, 'L', 'ml'];
  const size = unit === 'spoon' || n >= big ? big : 1;
  const name = size === big ? bigName : smallName;
  return range ? `${write(n / size, '', true)}~${write(Number(range) / size, name, true)}` : write(n / size, name);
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
  const sums = new Map<string, { from: number; to: number; range: boolean; units: Set<string> }>();
  const others = new Map<string, number>();
  for (const amount of amounts) {
    if (!amount) continue;
    const p = parse(amount);
    if (p) {
      const [key, size] = SAME[p.unit] ?? [p.unit, 1];
      const sum = sums.get(key) ?? { from: 0, to: 0, range: false, units: new Set<string>() };
      sums.set(key, {
        from: sum.from + p.from * size,
        to: sum.to + (p.to ?? p.from) * size,
        range: sum.range || p.to !== undefined,
        units: sum.units.add(p.unit),
      });
    } else others.set(amount, (others.get(amount) ?? 0) + 1);
  }
  return [
    ...[...sums].map(([key, s]) => total(s.from, key, s.range ? String(s.to) : '', s.units)),
    ...[...others].map(([text, count]) => (count > 1 && !VAGUE.test(text) ? `${text} ×${count}` : text)),
  ].join(' + ');
}

/** 저장해 둔 값은 레시피에 인분 수가 있으면 인분 수, 없으면 배수다. */
export function servingFactor(servings: string | undefined, saved: number | undefined): number {
  if (saved === undefined) return 1;
  const base = baseServings(servings);
  return base ? saved / base : saved;
}

/** 유튜브처럼 줄여 적는다. 2,211만, 1.4억, 8.5천. 소수는 버려서 실제보다 크게 보이지 않게 한다. */
export function viewsText(n: number): string {
  const one = (x: number) => String(Math.floor(x * 10) / 10);
  if (n >= 100_000_000) return `${one(n / 100_000_000)}억`;
  if (n >= 100_000) return `${String(Math.floor(n / 10_000)).replace(/\B(?=(\d{3})+$)/g, ',')}만`;
  if (n >= 10_000) return `${one(n / 10_000)}만`;
  if (n >= 1_000) return `${one(n / 1_000)}천`;
  return String(n);
}

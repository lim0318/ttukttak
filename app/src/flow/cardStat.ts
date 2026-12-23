export type CardStat = { avg: number; count: number };

/** 카드에 보이는 별점과 후기 수. 서버에 남긴 사람이 있으면 전체를, 없으면 이 폰에 내가 남긴 것을 쓴다. */
export function cardStat(mine: CardStat | undefined, server: { ratingAvg: number; ratingCount: number } | undefined): CardStat | undefined {
  if (server && server.ratingCount > 0) return { avg: server.ratingAvg, count: server.ratingCount };
  return mine;
}

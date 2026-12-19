// 모든 한도와 가격은 여기 한 곳에서만 정한다.
const MONTHLY_CAP_KRW = 10000;

export const config = {
  region: 'asia-northeast3',
  model: 'gemini-3.5-flash-lite',
  promptVersion: '2026-12-19-mmss',
  newPerUserPerDay: 3,
  attemptsPerUserPerDay: 6,
  failsPerVideoPerDay: 3,
  maxDurationSec: 1800,  lockTtlMs: 330_000,
  // 다른 요청의 분석을 기다리는 최대 시간. 함수 제한 시간(300초)보다 짧아야 한다.
  waitMs: 240_000,
  // 분석을 시작하기 전에 하루·월 지출 한도에서 미리 잡아 두는 어림 비용(30분 영상 상한 약 90원). 끝나면 실제 값으로 바로잡는다.
  reserveKrw: 100,
  searchesPerUserPerDay: 30,
  monthlyCapKrw: MONTHLY_CAP_KRW,
  // 실측(2026-12-18): 2~12분 영상 한 개에 8~38원, 30분이면 약 90원. 월 한도의 1/10 이면 하루에 평균 영상 40개쯤 된다.
  dailyCapKrw: MONTHLY_CAP_KRW / 10,
  // 출처: https://ai.google.dev/gemini-api/docs/pricing (gemini-3.5-flash-lite 입력 $0.30, 출력 $2.50 / 100만 토큰,
  // 영상은 입력과 같은 값). 환율은 1달러=1500원으로 넉넉하게 잡는다. 실제 청구와 대조해 확정할 것.
  price: { inputPerMTokKrw: 0.3 * 1500, outputPerMTokKrw: 2.5 * 1500 },
  metaRefreshMs: 30 * 24 * 3600 * 1000,
  searchCacheMs: 24 * 3600 * 1000,
} as const;

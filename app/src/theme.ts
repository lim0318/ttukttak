export const C = {
  bg: '#ffffff',
  /** 홈 밖의 화면 바탕. 그 위에 흰 카드를 올린다 */
  page: '#ffffff',
  /** 흰 바탕 위에서 내용을 묶는 아주 연한 회색 상자 */
  group: '#f7f8fa',
  ink: '#191f28',
  sub: '#6b7684',
  soft: '#f2f4f6',
  line: '#e5e8eb',
  band: '#f2f4f6',
  accSoft: '#f2f4f6',
  acc: '#191f28',
  onAcc: '#ffffff',
  /** 별점, 즐겨찾기 하트, 바로 가능 표시 */
  accent: '#f59e0b',
  /** 관심(하트)을 눌렀을 때. 홈의 3D 빨간 하트와 맞춘다 */
  heart: '#e5324a',
  /** 냉장고 기본 양념 박스의 연한 주황 바탕과 그 안 칩의 테두리 */
  warm: '#fff8ec',
  warmLine: '#f3e3c3',
  danger: '#b3261e',
  /** 어두운 바탕 위의 오류 글자 */
  dangerOnDark: '#fca5a5',
  dangerSoft: '#fdecea',
  /** 아래 막대에서 고르지 않은 칸 */
  idle: '#8b95a1',
  /** 아이콘의 기본 회색 */
  icon: '#4e5968',
  /** 아래 시트 위쪽 손잡이 */
  grip: '#d1d6db',
  /** 고친 레시피 표시 */
  edited: '#9a6a00',
  /** 확인됨 표시(흰 바탕, 어두운 바탕) */
  verified: '#0a7a63',
  verifiedSoft: '#e3f4ee',
  verifiedOnDark: '#7be0c3',
  fire: '#ff7a1a',
  /** 글 뒤를 어둡게 덮는 막 */
  scrim: 'rgba(0,0,0,0.4)',
  star: '#f59e0b',
  starOnDark: '#f59e0b',
};

/** 요리 화면의 어두운 바탕과 그 위의 색 */
export const DARK = { bg: '#17171c', ink: '#ffffff', sub: '#b0b0ba', card: '#24242b', button: '#2c2c34', rest: '#383840', box: '#71717a' };

/** 글자 크기 단계. 화면에서 숫자를 직접 쓰지 않고 이 이름으로 고른다. */
// 지금 글꼴(학교안심 나드리)에 맞춘 배율. 글꼴을 바꾸면 여기만 고친다.
export const fz = (n: number) => Math.round(n * 1.08);
export const FS = {
  micro: fz(11), small: fz(12), caption: fz(13), body: fz(15), lead: fz(16),
  large: fz(18), title: fz(20), head: fz(22), display: fz(26), hero: fz(36),
} as const;

/** 모서리 둥글기 단계 */
export const R = { sm: 10, md: 14, lg: 16, xl: 22, sheet: 26, pill: 999 } as const;

/** 간격. page 는 화면 양옆 여백이라 제목, 카드, 입력칸의 왼쪽 선이 모두 같다. */
export const S = { page: 16, card: 14, gap: 8, section: 10 } as const;

/** 움직임 길이(ms)와 눌렀을 때 줄어드는 정도. 앱의 모든 움직임이 이 값을 쓴다. */
/**
 * 스프링 값. response 는 도착까지 걸리는 대략의 초, damping 이 1 이면 튕기지 않는다(1 보다 작을수록 튕긴다).
 * 앱의 움직임은 튕김 없이 서는 것이 기본이고, 하트처럼 기쁜 순간만 따로 튕긴다.
 */
export const spring = (response: number, damping = 1) => {
  const w = (2 * Math.PI) / response;
  return { stiffness: w * w, damping: 2 * damping * w, mass: 1 } as const;
};

export const M = { press: 0.96, fade: 220, enter: 260, step: 40, bar: 300, pop: 1.3, bump: 1.15, pressFade: 0.85, star: 160, starStep: 90 } as const;

/** 회색 입력칸(검색, 직접 추가). 그림자나 테두리 없이 채움 하나만 쓴다. */
export const field = { backgroundColor: C.soft, borderRadius: R.md } as const;

// 직접 넣은 글꼴은 fontWeight 대신 굵기별 이름을 쓴다. 나드리는 가는 것과 굵은 것 두 가지다.
export const F = { r: 'Nadeuri', sb: 'NadeuriBold', b: 'NadeuriBold' };

export const FONTS = {
  [F.r]: require('../assets/fonts/HakgyoansimNadeuri-L.ttf'),
  [F.b]: require('../assets/fonts/HakgyoansimNadeuri-B.ttf'),
};

export const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
/** 목록 카드용. 큰 것(160KB)의 절반이 안 되는 640px 이라 빨리 뜬다. 위아래 검은 띠는 16:9 칸에서 잘린다. */
export const listThumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`;
/** 그 크기의 썸네일이 없는 영상은 작은 것으로 대신 받는다. */
export const thumbFallback = (uri: string) => uri.replace(/(maxres|sd)default/, 'mqdefault');

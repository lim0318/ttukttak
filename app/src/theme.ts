export const C = {
  bg: '#ffffff',
  /** 홈 밖의 화면 바탕. 그 위에 흰 카드를 올린다 */
  page: '#ffffff',
  ink: '#18181b',
  sub: '#71717a',
  soft: '#f4f4f5',
  line: '#e4e4e7',
  band: '#f4f4f5',
  accSoft: '#f4f4f5',
  acc: '#18181b',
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
  /** 아이콘의 기본 회색 */
  icon: '#52525b',
  /** 아래 시트 위쪽 손잡이 */
  grip: '#d4d4d8',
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
export const DARK = { bg: '#18181b', ink: '#ffffff', sub: '#a1a1aa', button: '#2f2f33', rest: '#3f3f46', box: '#71717a' };

/** 글자 크기 단계. 화면에서 숫자를 직접 쓰지 않고 이 이름으로 고른다. */
export const FS = { micro: 11, small: 12, caption: 13, body: 15, lead: 16, large: 18, title: 20, head: 22, display: 26, hero: 36 } as const;

/** 모서리 둥글기 단계 */
export const R = { sm: 10, md: 14, lg: 16, sheet: 22, pill: 999 } as const;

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

// 직접 넣은 글꼴은 fontWeight 대신 굵기별 이름을 쓴다.
export const F = { r: 'Pretendard-Regular', sb: 'Pretendard-SemiBold', b: 'Pretendard-Bold' };

export const FONTS = {
  [F.r]: require('../assets/fonts/Pretendard-Regular.otf'),
  [F.sb]: require('../assets/fonts/Pretendard-SemiBold.otf'),
  [F.b]: require('../assets/fonts/Pretendard-Bold.otf'),
};

export const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
/** 고화질 썸네일이 없는 영상은 이 크기로 대신 받는다. */
export const thumbFallback = (uri: string) => uri.replace('maxresdefault', 'mqdefault');

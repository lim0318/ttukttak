export const C = {
  bg: '#ffffff',
  ink: '#17211a',
  sub: '#66726a',
  soft: '#eef2ee',
  line: '#e5eae5',
  band: '#f1f4f2',
  onAccSoft: '#cfe3d6',
  acc: '#245c3a',
  onAcc: '#ffffff',
  danger: '#b3261e',
};

// 직접 넣은 글꼴은 fontWeight 대신 굵기별 이름을 쓴다.
export const F = { r: 'Pretendard-Regular', sb: 'Pretendard-SemiBold', b: 'Pretendard-Bold' };

export const FONTS = {
  [F.r]: require('../assets/fonts/Pretendard-Regular.otf'),
  [F.sb]: require('../assets/fonts/Pretendard-SemiBold.otf'),
  [F.b]: require('../assets/fonts/Pretendard-Bold.otf'),
};

export const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

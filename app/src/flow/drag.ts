// 시트를 끌어서 닫을 때의 계산. 손가락이 닿은 자리부터 따라가고, 놓는 순간의 속도를 이어받는다.

/** 막힌 쪽으로 끌 때의 고무줄. over 만큼 끌어도 dim 을 넘기지 않고, 끌수록 덜 따라온다. */
export function rubberband(over: number, dim: number, c = 0.55): number {
  if (over <= 0) return 0;
  return (over * dim * c) / (dim + c * over);
}

/** 지금 속도(px/초)로 놓았을 때 멈출 자리. d 는 속도가 줄어드는 정도(iOS 스크롤과 같은 값). */
export function project(pos: number, velocity: number, d = 0.998): number {
  return pos + ((velocity / 1000) * d) / (1 - d);
}

/** 놓은 자리와 속도로 멈출 자리가 창 높이의 절반을 넘으면 닫는다. */
export function shouldClose(pos: number, velocity: number, height: number): boolean {
  return project(pos, velocity) > height * 0.5;
}

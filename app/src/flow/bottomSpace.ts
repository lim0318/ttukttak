// 화면 아래에 뜨는 스낵바와 타이머 줄이 막대와 버튼을 가리지 않게 둘 높이. 휴대폰 아래 영역은 뺀 값이다.

/** 타이머 줄 높이(48)와 그 위 띄움(8) */
export const STRIP_SPACE = 56;

/** 아래 탭 막대의 높이 */
export const TAB_HEIGHT = 60;

/** 홈의 "레시피 추가" 버튼 높이, 대략의 폭, 아래에서 띄운 높이 */
export const FAB_SIZE = 48;
export const FAB_WIDTH = 140;
export const FAB_BOTTOM = TAB_HEIGHT + 12;

/** strip 이 null 이면 그 화면에는 타이머 줄을 띄우지 않는다. */
/** inverse 는 어두운 화면이라 스낵바를 밝게 뒤집는다. */
export type BottomSpace = { snack: number; strip: number | null; stripRight: number; inverse?: boolean };

/** footer 는 지금 탭 화면이 아래 막대 위에 고정 버튼을 띄웠는지(장보기) */
export function bottomSpace(segments: readonly string[], timers: number, footer = false): BottomSpace {
  const [first, second] = segments;
  const above = (strip: number, alone: number): BottomSpace => ({ strip, snack: timers ? strip + STRIP_SPACE : alone, stripRight: 16 });
  // 요리 화면은 타이머가 화면 안에 있다. 스낵바는 이전·다음 버튼과 타이머 위로 올린다.
  if (first === 'cook') return { strip: null, snack: 80 + timers * STRIP_SPACE, stripRight: 16, inverse: true };
  if (first === 'done') return { strip: null, snack: 24, stripRight: 16 };
  // 레시피 화면은 아래에 "요리 시작" 줄이 있다.
  if (first === 'recipe') return above(77, 77);
  if (first === '(tabs)') {
    // 홈의 타이머 줄은 "레시피 추가" 왼쪽에 둔다. 스낵바는 잠깐 뜨는 것이라 막대 바로 위에서 + 버튼을 덮는다.
    // 타이머 줄이 있으면 덮을 수 없으니 + 버튼 위로 올린다.
    if (!second || second === 'index') {
      return { strip: TAB_HEIGHT + 8, snack: timers ? FAB_BOTTOM + FAB_SIZE + 8 : FAB_BOTTOM, stripRight: FAB_WIDTH + 24 };
    }
    // 메뉴의 "장보기에 담기", 장보기의 "냉장고에 넣기" 버튼은 막대 위에 있다.
    if (second === 'menu' || footer) return above(TAB_HEIGHT + 70, TAB_HEIGHT + 70);
    return above(TAB_HEIGHT + 8, TAB_HEIGHT + 12);
  }
  if (first === 'admin' && second === '[videoId]') return above(90, 90);
  return above(16, 24);
}

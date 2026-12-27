import { bottomSpace, FAB_BOTTOM, FAB_SIZE } from '../src/flow/bottomSpace';

// 스낵바는 잠깐 뜨는 것이라 + 버튼은 잠깐 가려도 된다(사용자 결정).
// 가릴 때는 다 가려야 한다. 조금 남으면 같은 색이라 혹처럼 튀어나와 보인다.
test('홈의 스낵바는 막대 바로 위에서 + 버튼을 빈틈없이 덮는다', () => {
  expect(bottomSpace(['(tabs)'], 0)).toEqual({ snack: FAB_BOTTOM, strip: 68, stripRight: 80 });
});

test('홈에 타이머 줄이 있으면 스낵바는 줄과 + 버튼을 모두 비켜 위에 뜬다', () => {
  expect(bottomSpace(['(tabs)'], 1)).toEqual({ snack: FAB_BOTTOM + FAB_SIZE + 8, strip: 68, stripRight: 80 });
});

test('다른 탭에서는 막대 위, 타이머 줄이 있으면 스낵바는 그 위', () => {
  expect(bottomSpace(['(tabs)', 'shopping'], 0).snack).toBe(72);
  expect(bottomSpace(['(tabs)', 'shopping'], 1)).toEqual({ snack: 124, strip: 68, stripRight: 16 });
});

test('메뉴 탭은 "장보기에 담기" 버튼 위', () => {
  expect(bottomSpace(['(tabs)', 'menu'], 0).snack).toBe(130);
  expect(bottomSpace(['(tabs)', 'menu'], 1)).toEqual({ snack: 186, strip: 130, stripRight: 16 });
});

test('장보기의 고정 버튼이나 쿠팡 담기 창이 떠 있으면 그 높이만큼 위에 뜬다', () => {
  expect(bottomSpace(['(tabs)', 'shopping'], 0, 66).snack).toBe(130);
  expect(bottomSpace(['(tabs)', 'shopping'], 1, 256)).toEqual({ snack: 376, strip: 320, stripRight: 16 });
});

test('요리 화면과 요리 끝 화면에는 타이머 줄이 없고, 요리 화면 스낵바는 버튼과 타이머 위', () => {
  expect(bottomSpace(['cook', '[videoId]'], 0)).toMatchObject({ snack: 80, strip: null, inverse: true });
  expect(bottomSpace(['cook', '[videoId]'], 2)).toMatchObject({ snack: 192, strip: null });
  expect(bottomSpace(['done', '[videoId]'], 1).strip).toBeNull();
});

test('레시피 화면은 "뚝딱 만들기" 줄 위', () => {
  expect(bottomSpace(['recipe', '[videoId]'], 0)).toEqual({ snack: 77, strip: 77, stripRight: 16 });
  expect(bottomSpace(['recipe', '[videoId]'], 1)).toEqual({ snack: 133, strip: 77, stripRight: 16 });
});

test('나머지 화면은 아래 끝 가까이', () => {
  expect(bottomSpace(['review', '[videoId]'], 0).snack).toBe(24);
  expect(bottomSpace(['review', '[videoId]'], 1)).toEqual({ snack: 72, strip: 16, stripRight: 16 });
  expect(bottomSpace(['admin', '[videoId]'], 0).snack).toBe(90);
});

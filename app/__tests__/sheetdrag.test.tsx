import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet, Text } from 'react-native';
import Sheet, { SheetRow } from '../src/components/Sheet';

type History = { y: number; t: number; py: number; pt: number; sy: number; st: number };

// 손가락이 y 를 따라 움직인 기록을 PanResponder 가 읽는 모양으로 만든다.
const event = (h: History, x = 0, px = 0, sx = 0) => ({
  touchHistory: {
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: h.t,
    numberActiveTouches: 1,
    touchBank: [
      { touchActive: true, startPageX: sx, startPageY: h.sy, startTimeStamp: h.st, currentPageX: x, currentPageY: h.y, currentTimeStamp: h.t, previousPageX: px, previousPageY: h.py, previousTimeStamp: h.pt },
    ],
  },
  nativeEvent: {},
  persist: () => {},
});

type Point = [y: number, t: number, x?: number];

async function swipe(node: { props: Record<string, any> }, points: Point[], release = true) {
  const [y0, t0, x0 = 0] = points[0];
  let granted = false;
  for (let i = 1; i < points.length; i++) {
    const [y, t, x = 0] = points[i];
    const [py, pt, px = 0] = points[i - 1];
    const e = event({ y, t, py, pt, sy: y0, st: t0 }, x, px, x0);
    await act(async () => {
      if (!granted) {
        if (node.props.onMoveShouldSetResponderCapture?.(e)) {
          granted = true;
          node.props.onResponderGrant(e);
        }
      } else {
        node.props.onResponderMove(e);
      }
    });
  }
  if (!release) return granted;
  const [y, t, x = 0] = points[points.length - 1];
  const [py, pt, px = 0] = points[Math.max(0, points.length - 2)];
  await act(async () => {
    if (granted) node.props.onResponderRelease(event({ y, t, py, pt, sy: y0, st: t0 }, x, px, x0));
  });
  return granted;
}

// 시트가 지금 내려가 있는 거리(px)
const shift = () => (StyleSheet.flatten(screen.getByTestId('sheet').props.style).transform as { translateY: number }[])[0].translateY;

const layout = async (node: { props: Record<string, any> }, height = 300) => {
  await act(async () => node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } }));
};

const open = async (onClose = jest.fn(), scrolls = false) => {
  await render(
    <Sheet visible onClose={onClose} bottomInset={0} title="제목" scrolls={scrolls}>
      <SheetRow label="캘린더에 넣기" onPress={() => {}} />
      <Text>내용</Text>
    </Sheet>,
  );
  const sheet = screen.getByTestId('sheet');
  await layout(sheet);
  return { sheet, onClose };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('시트를 반 넘게 끌어내렸다 놓으면 닫힌다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[100, 0], [140, 100], [200, 200], [320, 400], [340, 700]]);
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1500));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('조금만 끌었다 천천히 놓으면 닫히지 않고 돌아온다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[100, 0], [110, 100], [130, 300], [140, 900]]);
  await act(async () => jest.advanceTimersByTime(2000));
  expect(onClose).not.toHaveBeenCalled();
});

test('조금만 끌어도 세게 던지면 닫힌다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[100, 0], [110, 10], [130, 20], [170, 30]]);
  await act(async () => jest.advanceTimersByTime(1500));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('위로 끌었다 놓아도 닫히지 않는다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[300, 0], [280, 50], [200, 150], [100, 300]]);
  await act(async () => jest.advanceTimersByTime(2000));
  expect(onClose).not.toHaveBeenCalled();
});

test('옆으로 미는 움직임은 시트가 가져가지 않는다', async () => {
  const { sheet } = await open();
  const taken = await swipe(sheet, [[100, 0, 0], [104, 50, 60], [108, 100, 140]]);
  expect(taken).toBe(false);
});

test('살짝 눌러 고르는 줄은 끌기에 가로채이지 않는다', async () => {
  const { sheet } = await open();
  const taken = await swipe(sheet, [[100, 0], [101, 50], [102, 100]]);
  expect(taken).toBe(false);
});

test('닫기로 넘어가며 키보드도 내린다', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [160, 100], [260, 200], [340, 300]]);
  expect(dismiss).toHaveBeenCalled();
  dismiss.mockRestore();
});

test('부모가 닫기를 받아 주지 않으면 시트는 제자리로 돌아와 화면을 막지 않는다', async () => {
  const onClose = jest.fn();
  const { sheet } = await open(onClose);
  await swipe(sheet, [[100, 0], [160, 100], [260, 200], [340, 300]]);
  await act(async () => jest.advanceTimersByTime(1500));
  expect(onClose).toHaveBeenCalledTimes(1);
  // 되돌아오는 중에 다시 잡을 수 있어야 한다
  const again = await swipe(sheet, [[100, 0], [110, 20], [120, 40]]);
  expect(again).toBe(true);
});

// 안에서 스크롤되는 시트(레시피 고르기, 재료 편집)는 머리 부분만 끌린다. 목록을 밀 때 시트가 같이 내려가면 안 된다.
test('안에서 스크롤되는 시트는 머리를 잡아야 끌린다', async () => {
  await open(jest.fn(), true);
  const sheet = screen.getByTestId('sheet');
  expect(sheet.props.onMoveShouldSetResponderCapture).toBeUndefined();
  const head = screen.getByTestId('sheet-head');
  await layout(sheet);
  const taken = await swipe(head, [[100, 0], [140, 100], [220, 200]]);
  expect(taken).toBe(true);
});

test('안에서 스크롤되지 않는 시트는 어디를 잡아도 끌린다', async () => {
  const { sheet } = await open();
  expect(typeof sheet.props.onMoveShouldSetResponderCapture).toBe('function');
  expect(screen.getByTestId('sheet-head').props.onMoveShouldSetResponderCapture).toBeUndefined();
});

test('닫기 줄과 뒷배경 누르기는 그대로 닫는다', async () => {
  const onClose = jest.fn();
  await open(onClose);
  await fireEvent.press(screen.getByLabelText('닫기'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('끄는 동안 시트는 손가락이 움직인 만큼 그대로 따라간다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [110, 20], [150, 60], [190, 100]], false);
  // 처음 닿아서 잡힌 자리(110)부터 센다
  expect(shift()).toBe(80);
});

test('놓으면 열린 자리로 부드럽게 돌아온다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [110, 100], [130, 300], [140, 900]]);
  expect(shift()).toBeGreaterThan(0);
  await act(async () => jest.advanceTimersByTime(2000));
  expect(shift()).toBeCloseTo(0, 1);
});

test('위로 끌면 고무줄처럼 조금만 따라오고 아래가 비어 보일 만큼은 올라가지 않는다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[400, 0], [390, 20], [300, 80], [100, 160]], false);
  expect(shift()).toBeLessThan(0);
  expect(shift()).toBeGreaterThan(-40);
  // 손가락이 90 움직였을 때보다 190 움직였을 때가 더 올라가지만 거의 차이가 없다
});

test('돌아오는 중에 다시 잡으면 그 자리에서 이어서 끌린다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [110, 100], [170, 300], [180, 900]]);
  await act(async () => jest.advanceTimersByTime(60));
  const mid = shift();
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(70);
  await swipe(sheet, [[100, 2000], [110, 2020], [130, 2040]], false);
  // 잡은 자리에서 이어서: 20만 더 갔다
  expect(shift()).toBeGreaterThan(mid + 15);
  expect(shift()).toBeLessThan(mid + 25);
});

test('닫기를 받아 주지 않으면 되돌아와서 화면을 막지 않는다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[100, 0], [160, 100], [260, 200], [340, 300]]);
  await act(async () => jest.advanceTimersByTime(600));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(shift()).toBeGreaterThan(200);
  await act(async () => jest.advanceTimersByTime(3000));
  expect(shift()).toBeCloseTo(0, 1);
});

test('닫는 끌기가 끝나면 시트는 화면 아래로 완전히 내려가 있다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [160, 100], [260, 200], [340, 300]]);
  await act(async () => jest.advanceTimersByTime(480));
  // 높이 300 에서 늘려둔 40 을 뺀 260(화면 아래 가장자리)을 넘어 있다
  expect(shift()).toBeGreaterThanOrEqual(260);
});

// 닫는 끌기가 끝난 뒤에 눈에 안 보이는 채로 오래 화면을 막으면 안 된다.
test('닫는 끌기는 시트가 화면 밖으로 나가는 즈음에 곧바로 닫기를 알린다', async () => {
  const { sheet, onClose } = await open();
  await swipe(sheet, [[100, 0], [160, 100], [260, 200], [340, 300]]);
  await act(async () => jest.advanceTimersByTime(480));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('돌아오는 움직임이 눈에 띄지 않게 끝나면 곧바로 눌러서 고를 수 있다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [110, 100], [130, 300], [140, 900]]);
  await act(async () => jest.advanceTimersByTime(450));
  expect(Math.abs(shift())).toBeLessThan(1);
  // 가운데를 건드려도 끌기로 잡아채지 않는다
  const touch = { ...event({ y: 100, t: 5000, py: 100, pt: 5000, sy: 100, st: 5000 }), nativeEvent: { touches: [{}] } };
  expect(sheet.props.onStartShouldSetResponderCapture(touch)).toBe(false);
});

test('움직이는 시트를 잡고 가만히 있으면 그 자리에 붙어 있다', async () => {
  const { sheet } = await open();
  await swipe(sheet, [[100, 0], [110, 100], [170, 300], [180, 900]]);
  await act(async () => jest.advanceTimersByTime(60));
  await swipe(sheet, [[100, 2000], [110, 2020]], false);
  const held = shift();
  expect(held).toBeGreaterThan(1);
  await act(async () => jest.advanceTimersByTime(400));
  expect(shift()).toBe(held);
});

// 누를 것이 없는 곳(머리의 제목, 사진, 빈 곳)에서 시작한 끌기도 시트가 처음부터 잡아야 한다.
// 누를 것이 있는 줄은 그 줄이 먼저 받고, 세로로 밀면 시트가 가져간다. 안 그러면 실제 휴대폰에서 머리를 잡고는 끌 수 없다.
const startTouch = (y: number, t: number) => ({ ...event({ y, t, py: y, pt: t, sy: y, st: t }), nativeEvent: { touches: [{}] } });

test('누를 것이 없는 곳에서 시작해도 시트가 바로 잡는다', async () => {
  const { sheet } = await open();
  expect(sheet.props.onStartShouldSetResponder(startTouch(100, 0))).toBe(true);
});

test('안에서 스크롤되는 시트는 머리에서 시작할 때만 바로 잡고 본문은 그대로 둔다', async () => {
  await open(jest.fn(), true);
  expect(screen.getByTestId('sheet').props.onStartShouldSetResponder).toBeUndefined();
  expect(screen.getByTestId('sheet-head').props.onStartShouldSetResponder(startTouch(100, 0))).toBe(true);
});

test('머리에서 시작해 세게 아래로 던지면 닫힌다', async () => {
  const { sheet, onClose } = await open();
  await act(async () => {
    sheet.props.onStartShouldSetResponder(startTouch(100, 0));
    sheet.props.onResponderGrant(startTouch(100, 0));
  });
  const move = async (y: number, t: number, py: number, pt: number) => {
    await act(async () => sheet.props.onResponderMove(event({ y, t, py, pt, sy: 100, st: 0 })));
  };
  await move(130, 10, 100, 0);
  await move(190, 20, 130, 10);
  expect(shift()).toBe(90);
  await act(async () => sheet.props.onResponderRelease(event({ y: 190, t: 20, py: 130, pt: 10, sy: 100, st: 0 })));
  await act(async () => jest.advanceTimersByTime(1500));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('머리를 살짝 눌렀다 떼기만 하면 시트는 그대로다', async () => {
  const { sheet, onClose } = await open();
  await act(async () => {
    sheet.props.onStartShouldSetResponder(startTouch(100, 0));
    sheet.props.onResponderGrant(startTouch(100, 0));
  });
  await act(async () => sheet.props.onResponderRelease(startTouch(100, 80)));
  await act(async () => jest.advanceTimersByTime(1500));
  expect(onClose).not.toHaveBeenCalled();
  expect(shift()).toBeCloseTo(0, 1);
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import DialogHost, { closeDialog, currentDialog, hideSnack, showConfirm, showInfo, showMenu, showSnack, SNACK_ACTION_MS, SNACK_EXIT_MS, SNACK_MS } from '../src/components/dialogs';
import { Animated, StyleSheet } from 'react-native';
import { FAB_SIZE } from '../src/flow/bottomSpace';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => {
  closeDialog();
  hideSnack();
});
afterAll(() => hideSnack());

test('확인 창은 취소하면 아무 일도 없고, 확인하면 한 번 실행하고 닫힌다', async () => {
  const onConfirm = jest.fn();
  await render(<DialogHost />);
  await act(async () => showConfirm({ title: '후기 삭제', message: '이 후기를 지울까요?', confirmLabel: '삭제', danger: true, onConfirm }));
  screen.getByText('이 후기를 지울까요?');
  await fireEvent.press(screen.getByRole('button', { name: '취소' }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(currentDialog()).toBeNull();
  await act(async () => showConfirm({ title: '후기 삭제', confirmLabel: '삭제', onConfirm }));
  await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(currentDialog()).toBeNull();
});

test('안내 창에는 닫기만 있다', async () => {
  await render(<DialogHost />);
  await act(async () => showInfo({ title: '운영 권한이 없어요' }));
  expect(screen.queryByRole('button', { name: '취소' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
  expect(currentDialog()).toBeNull();
});

test('메뉴는 제목 줄과 항목을 보이고, 항목을 누르면 닫고 실행한다', async () => {
  const edit = jest.fn();
  await render(<DialogHost />);
  await act(async () =>
    showMenu({
      title: '두부조림',
      subtitle: '백종원',
      items: [
        { label: '삭제', icon: 'trash', danger: true, onPress: jest.fn() },
        { label: '내용 고치기', icon: 'pencil', onPress: edit },
      ],
    }),
  );
  screen.getByText('두부조림');
  screen.getByText('백종원');
  await fireEvent.press(screen.getByRole('button', { name: '내용 고치기' }));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(currentDialog()).toBeNull();
});

test('버튼이 있는 스낵바는 5초, 없으면 2.5초 머문다', async () => {
  jest.useFakeTimers();
  await render(<DialogHost />);
  await act(async () => showSnack('담았어요'));
  await act(async () => jest.advanceTimersByTime(SNACK_MS - 100));
  screen.getByText('담았어요');
  await act(async () => jest.advanceTimersByTime(100 + SNACK_EXIT_MS + 50));
  expect(screen.queryByText('담았어요')).toBeNull();
  await act(async () => showSnack('뺐어요', { label: '되돌리기', onPress: jest.fn() }));
  await act(async () => jest.advanceTimersByTime(SNACK_ACTION_MS - 100));
  screen.getByText('뺐어요');
  await act(async () => jest.advanceTimersByTime(100 + SNACK_EXIT_MS + 50));
  expect(screen.queryByText('뺐어요')).toBeNull();
  jest.useRealTimers();
});

test('스낵바는 넘겨받은 높이만큼 위에 뜬다', async () => {
  await render(<DialogHost lift={146} />);
  await act(async () => showSnack('담았어요'));
  expect(StyleSheet.flatten(screen.getByTestId('snack').props.style).bottom).toBe(146);
});

test('스낵바는 글과 버튼을 보이고 시간이 지나면 사라진다', async () => {
  jest.useFakeTimers();
  const go = jest.fn();
  await render(<DialogHost />);
  await act(async () => showSnack('장보기에 담았어요 (재료 3개)', { label: '보기', onPress: go }));
  screen.getByText('장보기에 담았어요 (재료 3개)');
  await act(async () => jest.advanceTimersByTime(SNACK_ACTION_MS + SNACK_EXIT_MS + 10));
  expect(screen.queryByText('장보기에 담았어요 (재료 3개)')).toBeNull();
  await act(async () => showSnack('다시', { label: '보기', onPress: go }));
  await fireEvent.press(screen.getByRole('button', { name: '보기' }));
  expect(go).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS + 10));
  expect(screen.queryByText('다시')).toBeNull();
  jest.useRealTimers();
});

// 안드로이드 기본 알림창은 앱 모양과 달라서 쓰지 않는다. 확인 창과 메뉴는 components/dialogs 로 연다.
test('화면 코드에서 Alert 를 쓰지 않는다', () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== 'dev') walk(path);
      } else if (/\.(tsx?)$/.test(name) && /\bAlert\b/.test(readFileSync(path, 'utf8'))) found.push(path);
    }
  };
  walk(join(__dirname, '..', 'src'));
  expect(found).toEqual([]);
});

test('스낵바는 + 버튼을 덮을 만큼 높다', async () => {
  await render(<DialogHost />);
  await act(async () => showSnack('뺐어요'));
  const box = screen.getByText('뺐어요').parent!;
  expect(StyleSheet.flatten(box.props.style).minHeight).toBeGreaterThanOrEqual(FAB_SIZE);
});

test('확인 창은 아이콘 없이 왼쪽 정렬이다', async () => {
  await render(<DialogHost />);
  await act(async () => showConfirm({ title: '"두부조림"을 지울까요?', message: '내 후기 1개가 함께 지워져요.', confirmLabel: '삭제', onConfirm: jest.fn() }));
  for (const text of ['"두부조림"을 지울까요?', '내 후기 1개가 함께 지워져요.']) expect(StyleSheet.flatten(screen.getByText(text).props.style).textAlign).not.toBe('center');
  expect(currentDialog()).not.toHaveProperty('icon');
});

test('붙잡아 두는 스낵바는 다른 말이 올 때까지 남는다', async () => {
  jest.useFakeTimers();
  await render(<DialogHost />);
  await act(async () => showSnack('담는 중…', undefined, true));
  await act(async () => jest.advanceTimersByTime(60000));
  screen.getByText('담는 중…');
  await act(async () => showSnack('담았어요'));
  expect(screen.queryByText('담는 중…')).toBeNull();
  jest.useRealTimers();
});

// 스낵바는 아래에서 살짝 올라오며 나타나고, 사라질 때는 같은 길로 내려간다. 튕기지 않는다.
test('스낵바는 숨겨도 내려가는 동안은 남아 있고, 끝나면 사라진다', async () => {
  jest.useFakeTimers();
  await render(<DialogHost />);
  await act(async () => showSnack('담았어요'));
  await act(async () => hideSnack());
  screen.getByText('담았어요');
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS / 2));
  screen.getByText('담았어요');
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS));
  expect(screen.queryByText('담았어요')).toBeNull();
  jest.useRealTimers();
});

test('내려가는 중인 스낵바는 눌리지 않는다', async () => {
  jest.useFakeTimers();
  await render(<DialogHost />);
  await act(async () => showSnack('뺐어요', { label: '되돌리기', onPress: jest.fn() }));
  expect(screen.getByTestId('snack').props.pointerEvents).toBe('box-none');
  await act(async () => hideSnack());
  expect(screen.getByTestId('snack').props.pointerEvents).toBe('none');
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS + 10));
  jest.useRealTimers();
});

test('연달아 띄우면 들어오는 움직임을 다시 하지 않고 글만 바뀐다', async () => {
  jest.useFakeTimers();
  const spy = jest.spyOn(Animated, 'spring');
  await render(<DialogHost />);
  await act(async () => showSnack('메뉴에 넣었어요'));
  const first = spy.mock.calls.length;
  expect(first).toBe(1);
  await act(async () => jest.advanceTimersByTime(300));
  await act(async () => showSnack('장보기에 담았어요'));
  expect(screen.queryByText('메뉴에 넣었어요')).toBeNull();
  screen.getByText('장보기에 담았어요');
  expect(screen.getAllByTestId('snack')).toHaveLength(1);
  expect(spy.mock.calls.length).toBe(first);
  await act(async () => hideSnack());
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS + 10));
  spy.mockRestore();
  jest.useRealTimers();
});

test('내려가는 중에 새 말이 오면 사라지지 않고 그대로 이어서 올라온다', async () => {
  jest.useFakeTimers();
  await render(<DialogHost />);
  await act(async () => showSnack('담았어요'));
  await act(async () => hideSnack());
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS / 2));
  await act(async () => showSnack('다시 담았어요'));
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS * 2));
  screen.getByText('다시 담았어요');
  expect(screen.getByTestId('snack').props.pointerEvents).toBe('box-none');
  await act(async () => hideSnack());
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS + 10));
  jest.useRealTimers();
});

test('들어올 때와 나갈 때 모두 튕기지 않는 스프링이다', async () => {
  jest.useFakeTimers();
  const spy = jest.spyOn(Animated, 'spring');
  await render(<DialogHost />);
  await act(async () => showSnack('담았어요'));
  await act(async () => hideSnack());
  const configs = spy.mock.calls.map(c => c[1] as { stiffness: number; damping: number; mass: number; overshootClamping?: boolean; toValue: number });
  expect(configs.map(c => c.toValue)).toEqual([1, 0]);
  for (const c of configs) {
    expect(c.overshootClamping).toBe(true);
    expect(c.damping ** 2).toBeCloseTo(4 * c.stiffness * c.mass, 4);
  }
  // 나갈 때가 들어올 때보다 빠르다
  expect(configs[1].stiffness).toBeGreaterThan(configs[0].stiffness);
  await act(async () => jest.advanceTimersByTime(SNACK_EXIT_MS + 10));
  spy.mockRestore();
  jest.useRealTimers();
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import CookView, { forgetCooking } from '../src/components/CookView';
import { useTabSpace } from '../src/components/TabBar';
import DialogHost, { hideSnack } from '../src/components/dialogs';
import TimerStrip from '../src/components/TimerStrip';
import { cancelTimer, getTimers, startTimer } from '../src/flow/timers';
import type { Recipe } from '../src/shared/recipe';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '', createdAt: 1, durationSec: 100,
  ingredients: [], steps: [
    { text: '5분 끓인다', ingredients: [], startSec: 0, endSec: 10 },
    { text: '굽는다', ingredients: [], startSec: 10, endSec: 20 },
    { text: '담는다', ingredients: [], startSec: 20, endSec: 30 },
  ],
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  forgetCooking(recipe.videoId);
  hideSnack();
});
afterEach(() => {
  getTimers().forEach(t => cancelTimer(t.id));
  hideSnack();
  jest.useRealTimers();
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const cook = (onFinish?: () => void) => (
  <>
    <CookView recipe={recipe} onChange={() => {}} onFinish={onFinish} />
    <DialogHost />
  </>
);

test('요리 화면을 나갔다 오면 보던 단계부터 하고, 처음부터 할 수도 있다', async () => {
  const first = await render(cook());
  await press('다음 단계');
  await first.unmount();
  await render(cook());
  screen.getByText('3단계 중 2단계');
  screen.getByText('2단계부터 이어서 해요');
  await press('처음부터');
  screen.getByText('3단계 중 1단계');
});

test('다 만들고 나면 다음에는 처음부터 한다', async () => {
  const first = await render(cook(jest.fn()));
  await press('다음 단계');
  await press('다음 단계');
  await press('다 만들었어요');
  await first.unmount();
  await render(cook());
  screen.getByText('3단계 중 1단계');
  expect(screen.queryByText(/이어서 해요/)).toBeNull();
});

test('타이머 줄은 요리 이름과 남은 시간을 보여 주고, 누르면 그 요리 화면으로 간다', async () => {
  await render(<TimerStrip bottom={16} right={16} />);
  expect(screen.queryByRole('button')).toBeNull();
  await act(async () => startTimer('1단계', 300, { videoId: recipe.videoId, dish: '두부조림' }));
  screen.getByText('두부조림 1단계');
  screen.getByText('5:00');
  await act(() => jest.advanceTimersByTimeAsync(61_000));
  screen.getByText('3:59');
  await press('두부조림 1단계 타이머 보기');
  expect(mockPush).toHaveBeenCalledWith('/cook/aaaaaaaaaaa');
  // 도는 타이머는 줄에서 지우지 않는다(요리 화면에서 지운다).
  expect(screen.queryByRole('button', { name: '두부조림 1단계 타이머 지우기' })).toBeNull();
});

test('여러 개면 먼저 끝날 것을 보여 주고, 끝난 것은 줄에서 지울 수 있다', async () => {
  await render(<TimerStrip bottom={16} right={16} />);
  await act(async () => startTimer('3단계', 600, { videoId: recipe.videoId, dish: '두부조림' }));
  await act(async () => startTimer('1단계', 30, { videoId: recipe.videoId, dish: '두부조림' }));
  screen.getByText('두부조림 1단계 외 1개');
  await act(() => jest.advanceTimersByTimeAsync(31_000));
  screen.getByText('끝났어요');
  await press('두부조림 1단계 타이머 지우기');
  screen.getByText('두부조림 3단계');
});

test('타이머 줄이 뜨면 목록 아래 여백이 그만큼 늘어난다', async () => {
  function Space() {
    return <Text>{useTabSpace()}</Text>;
  }
  await render(<Space />);
  screen.getByText('84');
  await act(async () => startTimer('1단계', 30));
  screen.getByText('140');
});

test('요리 화면에서 건 타이머에는 그 요리 이름이 붙는다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  await press('5분 타이머');
  expect(getTimers()[0]).toMatchObject({ videoId: 'aaaaaaaaaaa', dish: '두부조림', label: '1단계' });
});

test('요리 화면에서 도는 타이머를 지우면 되돌릴 수 있다', async () => {
  await render(cook());
  await press('5분 타이머');
  await act(() => jest.advanceTimersByTimeAsync(3000));
  await press('1단계 타이머 지우기');
  expect(getTimers()).toEqual([]);
  screen.getByText('타이머를 삭제했어요');
  await press('되돌리기');
  expect(getTimers()).toMatchObject([{ label: '1단계', dish: '두부조림', left: 297 }]);
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Vibration } from 'react-native';
import CookView, { forgetCooking } from '../src/components/CookView';
import { cancelTimer, getTimers, startTimer } from '../src/flow/timers';
import type { Recipe } from '../src/shared/recipe';
import { clock, findTimes } from '../src/shared/time';

jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('@expo/vector-icons/Feather', () => () => null);

test.each([
  ['5분 끓인다', [300]],
  ['30초간 볶는다', [30]],
  ['1시간 10분 재운다', [4200]],
  ['1분 30초 데운다', [90]],
  ['1분 반 데운다', [90]],
  ['1시간 반 재운다', [5400]],
  ['5분 반죽한다', [300]],
  ['2~3분 굽는다', [120]],
  ['중불에서 3분, 약불에서 10분', [180, 600]],
  ['180도 오븐에 2인분을 넣는다', []],
  ['충분히 볶는다', []],
])('%s', (text, seconds) => expect(findTimes(text)).toEqual(seconds));

test('남은 시간 표시', () => {
  expect(clock(300)).toBe('5:00');
  expect(clock(65)).toBe('1:05');
  expect(clock(4200)).toBe('1:10:00');
});

const recipe: Recipe = {
  videoId: 'a', title: 't', channel: '', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }],
  steps: [
    { text: '5분 끓인다', ingredients: ['두부'], startSec: 0, endSec: 10 },
    { text: '담는다', ingredients: [], startSec: 10, endSec: 20 },
  ],
};

// 같은 레시피를 다시 열면 보던 단계부터라, 테스트마다 처음으로 돌린다.
beforeEach(() => {
  forgetCooking('a');
  jest.useFakeTimers();
});
afterEach(() => {
  getTimers().forEach(t => cancelTimer(t.id));
  jest.useRealTimers();
});

test('타이머는 다음 단계에서도 가고, 끝나면 울리고 지울 수 있다', async () => {
  const buzz = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '5분 타이머' }));
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
  screen.getByText('5:00');
  await fireEvent.press(screen.getByRole('button', { name: '다음 단계' }));
  await act(() => jest.advanceTimersByTimeAsync(61_000));
  screen.getByText('3:59');
  await act(() => jest.advanceTimersByTimeAsync(240_000));
  screen.getByText('끝났어요');
  expect(buzz).toHaveBeenCalled();
  // 앱을 보고 있으면 예약을 기다리지 않고 바로 소리를 낸다.
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('n1');
  expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
    expect.objectContaining({ trigger: { channelId: 'timer' } }),
  );
  await fireEvent.press(screen.getByRole('button', { name: '1단계 타이머 지우기' }));
  expect(screen.queryByText('끝났어요')).toBeNull();
});

test('넣은 재료는 눌러서 체크해 둔다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  const box = screen.getByRole('checkbox', { name: '두부 1모' });
  await fireEvent.press(box);
  expect(screen.getByRole('checkbox', { name: '두부 1모' }).props.accessibilityState.checked).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: '재료 전체 보기' }));
  // 전체 보기는 목록을 바꿔 보여주므로 한 번만 나오고, 체크는 그대로다.
  expect(screen.getAllByRole('checkbox', { name: '두부 1모', checked: true })).toHaveLength(1);
});

test('앱 밖의 알림에는 요리 이름과 단계가 함께 나온다', async () => {
  jest.spyOn(Notifications, 'requestPermissionsAsync').mockResolvedValue({ granted: true } as never);
  const scheduled = jest.spyOn(Notifications, 'scheduleNotificationAsync').mockResolvedValue('n1');
  startTimer('5단계', 180, { videoId: 'a', dish: '김치볶음밥' });
  await getTimers()[0].notice;
  expect(scheduled.mock.calls[scheduled.mock.calls.length - 1][0].content.body).toBe('김치볶음밥 5단계');
});

test('앱 밖에서 이미 알린 타이머는 돌아왔을 때 다시 울리지 않는다', async () => {
  const buzz = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  buzz.mockClear();
  (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('notice');
  startTimer('1단계', 60);
  jest.setSystemTime(Date.now() + 120_000);
  await act(() => jest.advanceTimersByTimeAsync(600));
  expect(getTimers()[0].left).toBe(0);
  expect(buzz).not.toHaveBeenCalled();
});

import { fireEvent, render, screen } from '@testing-library/react-native';
import CookView from '../src/components/CookView';
import type { Recipe } from '../src/shared/recipe';

jest.mock('react-native-webview', () => ({ WebView: () => null }));

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }, { name: '쪽파' }],
  steps: [
    { text: '두부를 썬다', details: ['1cm 두께'], ingredients: ['두부'], startSec: 1, endSec: 20 },
    { text: '굽는다', ingredients: ['쪽파'], startSec: 18, endSec: 100 },
    { text: '담는다', ingredients: [], startSec: 30, endSec: 40 },
  ],
};

test('walks through the steps and shows details', async () => {
  const onFinish = jest.fn();
  await render(<CookView recipe={recipe} onChange={() => {}} onFinish={onFinish} />);
  screen.getByText('3단계 중 1단계');
  screen.getByText('두부를 썬다');
  screen.getByText('• 1cm 두께');
  screen.getByRole('checkbox', { name: '두부 1모' });
  expect(screen.getByRole('button', { name: '이전' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: '다음 단계' }));
  screen.getByText('3단계 중 2단계');
  screen.getByRole('checkbox', { name: '쪽파 (분량 안 나옴)' });
  await fireEvent.press(screen.getByRole('button', { name: '다음 단계' }));
  // 마지막 단계에서는 "다음" 대신 끝내는 버튼이 나온다.
  expect(screen.queryByRole('button', { name: '다음 단계' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '다 만들었어요' }));
  expect(onFinish).toHaveBeenCalledTimes(1);
});
test('nudging the start reports the changed recipe', async () => {
  const onChange = jest.fn();
  await render(<CookView recipe={recipe} onChange={onChange} />);
  await fireEvent.press(screen.getByRole('button', { name: '장면 맞추기' }));
  await fireEvent.press(screen.getByRole('button', { name: '시작 +2초' }));
  expect(onChange.mock.calls[0][0].steps[0].startSec).toBe(3);
});
test('인분 배수를 재료에 반영한다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} factor={2} />);
  screen.getByRole('checkbox', { name: '두부 2모' });
});

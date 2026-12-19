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
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  screen.getByText('1 / 3단계');
  screen.getByText('두부를 썬다');
  screen.getByText('• 1cm 두께');
  screen.getByText('두부 1모');
  expect(screen.getByRole('button', { name: '이전' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: '다음' }));
  screen.getByText('2 / 3단계');
  screen.getByText('쪽파 (분량 안 나옴)');
  await fireEvent.press(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
});
test('nudging the start reports the changed recipe', async () => {
  const onChange = jest.fn();
  await render(<CookView recipe={recipe} onChange={onChange} />);
  await fireEvent.press(screen.getByRole('button', { name: '장면 ±2초' }));
  await fireEvent.press(screen.getByRole('button', { name: '시작 +2초' }));
  expect(onChange.mock.calls[0][0].steps[0].startSec).toBe(3);
});
test('인분 배수를 재료에 반영한다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} factor={2} />);
  screen.getByText('두부 2모');
});

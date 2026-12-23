import { fireEvent, render, screen } from '@testing-library/react-native';
import CookView, { forgetCooking } from '../src/components/CookView';
import DialogHost, { hideSnack, showSnack } from '../src/components/dialogs';
import { C } from '../src/theme';
import type { Recipe } from '../src/shared/recipe';

jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '', createdAt: 1, durationSec: 500,
  ingredients: [{ name: '두부', amount: '1모' }, { name: '간장', amount: '2큰술' }],
  steps: [{ text: '두부를 썬다', ingredients: ['두부'], startSec: 414, endSec: 455 }],
};

beforeEach(() => forgetCooking(recipe.videoId));
afterAll(() => hideSnack());

test('위에 닫기와 요리 이름이 있고, 영상에는 반복하는 구간이 적힌다', async () => {
  const onClose = jest.fn();
  await render(<CookView recipe={recipe} onChange={() => {}} onClose={onClose} />);
  screen.getByText('두부조림');
  screen.getByText('↻ 6:54 – 7:35 반복 중');
  await fireEvent.press(screen.getByRole('button', { name: '요리 닫기' }));
  expect(onClose).toHaveBeenCalled();
});

test('반복을 끄면 구간만 적는다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} loop={false} />);
  screen.getByText('↻ 6:54 – 7:35');
});

test('속도는 오른쪽 위를 눌러 고른다', async () => {
  const onRate = jest.fn();
  await render(<CookView recipe={recipe} onChange={() => {}} rate={1.25} onRate={onRate} />);
  expect(screen.queryByText('재생 속도')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '재생 속도 1.25배' }));
  screen.getByText('재생 속도');
  expect(screen.getByRole('button', { name: '1.25배' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: '0.5배' }));
  expect(onRate).toHaveBeenCalledWith(0.5);
  expect(screen.queryByText('재생 속도')).toBeNull();
});

test('재료는 이름과 분량을 나눠 적고, 전체 보기는 목록을 바꿔 보여준다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  screen.getByText('두부');
  screen.getByText('1모');
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: '재료 전체 보기' }));
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  screen.getByRole('button', { name: '재료 접기' });
});

test('어두운 화면에서는 스낵바를 밝게 뒤집는다', async () => {
  await render(<DialogHost inverse />);
  await jest.requireActual('@testing-library/react-native').act(async () => showSnack('알림'));
  expect(screen.getByText('알림')).toHaveStyle({ color: C.ink });
});

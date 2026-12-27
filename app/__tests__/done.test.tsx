import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Done from '../src/app/done/[videoId]';
import { queueRating } from '../src/flow/ratingSync';
import { currentSnack, hideSnack } from '../src/components/dialogs';
import { addReview } from '../src/db/reviews';
import { getRecipe } from '../src/db/recipes';
import { rememberPreview } from '../src/flow/previewCache';
import { C } from '../src/theme';

const mockBack = jest.fn();
const mockDb = {};
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }), useLocalSearchParams: () => ({ videoId: 'abcdefghijk' }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('../src/flow/ratingSync', () => ({ queueRating: jest.fn() }));
jest.mock('../src/db/reviews', () => ({
  ...jest.requireActual('../src/db/reviews'),
  addReview: jest.fn(async () => {}),
  listReviews: jest.fn(async () => [{ stars: 4 }, { stars: 5 }]),
}));
const mockRecipe = { videoId: 'abcdefghijk', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 60, ingredients: [], steps: [] };
jest.mock('../src/db/recipes', () => ({ getRecipe: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  hideSnack();
  (getRecipe as jest.Mock).mockResolvedValue(mockRecipe);
});
afterAll(() => hideSnack());

test('별을 골라야 남길 수 있고, 남기면 평균을 서버에 올리고 돌아간다', async () => {
  await render(<Done />);
  await screen.findByText('두부조림, 맛있게 드세요');
  screen.getByText('다 만들었어요');
  screen.getByText('어땠어요?');
  expect(screen.getByRole('button', { name: '후기 남기기' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '후기 남기기' })).toHaveStyle({ backgroundColor: C.line });
  // 안 고른 별은 테두리가 아니라 회색으로 채운다.
  expect(screen.queryByText('☆')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '별 4개' }));
  await fireEvent.changeText(screen.getByPlaceholderText('다음엔 어떻게 만들지 적어 두세요'), '맛있다');
  await fireEvent.press(screen.getByRole('button', { name: '후기 남기기' }));
  expect(addReview).toHaveBeenCalledWith(mockDb, 'abcdefghijk', 4, '맛있다');
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(queueRating).toHaveBeenCalledWith(mockDb, 'abcdefghijk', 4.5);
  expect(currentSnack()?.text).toBe('후기를 남겼어요');
});

test('건너뛰기는 아무것도 남기지 않고 돌아간다. 같은 일을 하는 ✕는 따로 없다', async () => {
  await render(<Done />);
  await fireEvent.press(await screen.findByRole('button', { name: '건너뛰기' }));
  expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(addReview).not.toHaveBeenCalled();
});

test('담지 않은 미리보기 레시피는 별점을 묻지 않는다', async () => {
  (getRecipe as jest.Mock).mockResolvedValue(null);
  rememberPreview(mockRecipe);
  await render(<Done />);
  await screen.findByText('두부조림, 맛있게 드세요');
  expect(screen.queryByText('어땠어요?')).toBeNull();
  expect(screen.queryByRole('button', { name: '후기 남기기' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

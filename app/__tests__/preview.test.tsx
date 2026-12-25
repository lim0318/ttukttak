import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';
import RecipeScreen from '../src/app/recipe/[videoId]';
import { saveRecipe } from '../src/db/recipes';
import { setState } from '../src/db/meta';

const mockDb = {};
const mockPreview = jest.fn();
const mockSaved = jest.fn(async () => {});
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn(), callSearch: jest.fn(), callReport: jest.fn() }));
jest.mock('../src/api/analyze', () => ({ fetchPreview: (...a: unknown[]) => mockPreview(...a) }));
jest.mock('../src/api/community', () => ({ markSaved: (...a: unknown[]) => mockSaved(...(a as [])), sendRating: jest.fn(), fetchPopular: jest.fn(async () => null) }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
    useLocalSearchParams: () => ({ videoId: 'abcdefghijk' }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    usePreventRemove: () => {},
    Stack: { Screen: ({ options }: { options: { headerRight?: () => React.ReactNode } }) => options.headerRight?.() ?? null },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({ addFromRecipe: jest.fn(), listPantry: jest.fn(async () => []), setPantry: jest.fn() }));
jest.mock('../src/db/reviews', () => ({ ...jest.requireActual('../src/db/reviews'), listReviews: jest.fn(async () => []) }));
jest.mock('../src/db/recipes', () => ({ getRecipe: jest.fn(async () => null), saveRecipe: jest.fn(async () => {}), deleteRecipe: jest.fn() }));
jest.mock('../src/db/meta', () => ({
  getState: jest.fn(async () => ({ favorite: false, have: [] })),
  setState: jest.fn(async () => {}),
}));

const recipe = {
  videoId: 'abcdefghijk', title: '계란말이', channel: '채널', createdAt: 1, durationSec: 60, cuisine: '한식', category: '반찬',
  ingredients: [{ name: '달걀', amount: '4개' }], steps: [{ text: '굽는다', ingredients: [], startSec: 0, endSec: 9 }],
};

afterAll(() => hideSnack());
beforeEach(() => mockPreview.mockResolvedValue({ recipe, stats: { ratingSum: 43, ratingCount: 9 } }));

test('폰에 없는 레시피는 미리보기로 열리고 고치기·삭제가 없다', async () => {
  closeDialog();
  await render(
    <>
      <RecipeScreen />
      <DialogHost />
    </>,
  );
  await screen.findByText('관심을 누르면 내 레시피에 저장돼요');
  screen.getByText(/4.8 \(9\)/);
  expect(screen.queryByRole('button', { name: '후기 보기' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '더보기' }));
  screen.getByRole('button', { name: '틀린 곳 알리기' });
  expect(screen.queryByRole('button', { name: '내용 고치기' })).toBeNull();
  expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
  expect(saveRecipe).not.toHaveBeenCalled();
  expect(setState).not.toHaveBeenCalled();
});

test('♡를 누르면 내 폰에 담기고 서버에 알린다', async () => {
  hideSnack();
  await render(
    <>
      <RecipeScreen />
      <DialogHost />
    </>,
  );
  await screen.findByText('관심을 누르면 내 레시피에 저장돼요');
  await fireEvent.press(screen.getByRole('button', { name: '관심' }));
  await waitFor(() => expect(saveRecipe).toHaveBeenCalledWith(mockDb, expect.objectContaining({ videoId: 'abcdefghijk', source: 'heart' })));
  expect(setState).toHaveBeenCalledWith(mockDb, 'abcdefghijk', { favorite: true });
  expect(mockSaved).toHaveBeenCalledWith('abcdefghijk', true);
  await screen.findByText('내 레시피에 담았어요. 이제 고칠 수 있어요.');
  expect(screen.queryByText('관심을 누르면 내 레시피에 저장돼요')).toBeNull();
});

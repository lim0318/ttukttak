import { fireEvent, render, screen } from '@testing-library/react-native';
import Profile from '../src/app/(tabs)/profile';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';

const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]), router: { navigate: jest.fn() } };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-image-picker', () => ({}));
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/api/community', () => ({ markSaved: jest.fn(), fetchPopular: jest.fn(async () => null), fetchRatings: jest.fn(async () => ({})) }));
jest.mock('../src/db/meta', () => ({ getSettings: jest.fn(async () => ({ name: '러셀' })), listStates: jest.fn(async () => ({ a: { favorite: true } })), setSetting: jest.fn(), setState: jest.fn() }));
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [{ videoId: 'a', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 1, ingredients: [{ name: '두부' }], steps: [] }]),
  deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/reviews', () => ({
  ...jest.requireActual('../src/db/reviews'),
  listAllReviews: jest.fn(async () => []),
  reviewStats: jest.fn(async () => ({ a: { avg: 5, count: 1 } })),
}));
jest.mock('../src/db/shopping', () => ({ listPantry: jest.fn(async () => ['두부']) }));
afterAll(() => hideSnack());

test('관심은 한 줄씩 보이고, 누르면 레시피, 길게 누르면 홈과 같은 메뉴', async () => {
  closeDialog();
  await render(
    <>
      <Profile />
      <DialogHost />
    </>,
  );
  await fireEvent.press(await screen.findByRole('button', { name: /^관심/ }));
  // 서버에 평가가 없으면 내가 남긴 후기 수다.
  screen.getByText(/\(1\)/);
  screen.getByLabelText('지금 만들 수 있어요');
  const cell = screen.getByRole('button', { name: '두부조림' });
  await fireEvent.press(cell);
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/a');
  await fireEvent(cell, 'longPress');
  screen.getByRole('button', { name: '관심 빼기' });
});

test('프로필 수정은 따로 열린다', async () => {
  closeDialog();
  await render(<Profile />);
  await fireEvent.press(await screen.findByRole('button', { name: /프로필 수정/ }));
  expect(mockRouter.push).toHaveBeenCalledWith('/profile-edit');
});

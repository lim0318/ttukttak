import { fireEvent, render, screen } from '@testing-library/react-native';
import UserScreen from '../src/app/user/[uid]';
import ProfileEdit, { birthDigits, birthValue } from '../src/app/profile-edit';
import { setSetting } from '../src/db/meta';

const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useLocalSearchParams: () => ({ uid: 'u1' }), Stack: { Screen: () => null }, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
jest.mock('../src/api/community', () => ({
  fetchUserReviews: jest.fn(async () => ({ name: '요리초보', items: [{ id: 'r', uid: 'u1', videoId: 'abcdefghijk', dish: '김치찌개', stars: 4, text: '설탕은 반만', createdAt: 1 }] })),
}));
jest.mock('../src/flow/ratingSync', () => ({ flushRatings: jest.fn() }));
jest.mock('../src/db/meta', () => ({ getSettings: jest.fn(async () => ({ name: '러셀', gender: '', birth: '' })), setSetting: jest.fn() }));

test('그 사람의 후기에서 요리를 누르면 레시피로 간다', async () => {
  await render(<UserScreen />);
  await screen.findByText('요리초보');
  screen.getByText('설탕은 반만');
  await fireEvent.press(screen.getByRole('button', { name: '김치찌개' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/abcdefghijk');
});

test('생년월일은 숫자만 받아 점을 찍고, 14세 미만은 저장하지 않는다', async () => {
  expect(birthDigits('1998.03.1')).toBe('1998 . 03 . 1');
  expect(birthValue('1998 . 03 . 18')).toBe('1998-03-18');
  expect(birthValue('')).toBe('');
  expect(birthValue('1998 . 03')).toBeNull();
  await render(<ProfileEdit />);
  await fireEvent.changeText(await screen.findByDisplayValue('러셀'), '러셀이');
  await fireEvent.changeText(screen.getByLabelText('생년월일'), '20200101');
  await fireEvent.press(screen.getByRole('button', { name: '저장' }));
  screen.getByText('만 14세 미만은 생년월일을 저장할 수 없어요.');
  expect(setSetting).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('생년월일'), '19980318');
  await fireEvent.press(screen.getByRole('button', { name: '여성' }));
  await fireEvent.press(screen.getByRole('button', { name: '저장' }));
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'name', '러셀이');
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'gender', 'female');
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'birth', '1998-03-18');
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'profileDirty', true);
});

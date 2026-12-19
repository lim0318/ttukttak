import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Settings from '../src/app/settings';
import { resetAdmin } from '../src/api/admin';

const mockRouter = { push: jest.fn() };
const mockWhoami = jest.fn();
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));
jest.mock('../src/db/meta', () => ({
  getSettings: jest.fn(async () => ({ autoLoop: true, keepAwake: true, fontScale: 1 })),
  setSetting: jest.fn(),
}));
jest.mock('../src/api/auth', () => ({ signOutAll: jest.fn() }));
jest.mock('../src/api/call', () => ({ callAdmin: (...a: unknown[]) => mockWhoami(...a) }));

beforeEach(() => {
  resetAdmin();
  mockRouter.push.mockClear();
});

test('운영자 계정이면 설정에 운영 줄이 나오고, 누르면 운영 화면으로 간다', async () => {
  mockWhoami.mockResolvedValue({ ok: true, admin: true, uid: 'u1' });
  await render(<Settings />);
  await fireEvent.press(await screen.findByRole('button', { name: '운영' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/admin');
});

test('운영자가 아니면 운영 줄이 없고, 버전 줄을 여러 번 눌러도 아무 일도 없다', async () => {
  mockWhoami.mockResolvedValue({ ok: true, admin: false, uid: 'u2' });
  await render(<Settings />);
  await screen.findByText('버전');
  await waitFor(() => expect(mockWhoami).toHaveBeenCalled());
  expect(screen.queryByRole('button', { name: '운영' })).toBeNull();
  for (let i = 0; i < 8; i++) fireEvent.press(screen.getByText('버전'));
  expect(mockRouter.push).not.toHaveBeenCalled();
});

import { fireEvent, render, screen } from '@testing-library/react-native';
import Settings from '../src/app/settings';
import { closeDialog, currentDialog } from '../src/components/dialogs';

jest.mock('../src/flow/account', () => ({ deleteAccount: jest.fn() }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn(), back: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../src/api/admin', () => ({ useIsAdmin: () => false, resetAdmin: jest.fn() }));
jest.mock('../src/api/auth', () => ({ signOutAll: jest.fn() }));
jest.mock('../src/db/meta', () => ({ getSettings: jest.fn(async () => ({ autoLoop: true, keepAwake: true, fontScale: 1 })), setSetting: jest.fn() }));

test('글자 크기는 한 줄에 들어가는 짧은 이름 다섯 개다', async () => {
  await render(<Settings />);
  for (const name of ['최소', '작게', '보통', '크게', '최대']) await screen.findByRole('button', { name });
  expect(screen.queryByRole('button', { name: '아주 크게' })).toBeNull();
  expect(screen.getByRole('button', { name: '보통' })).toBeSelected();
});

test('로그아웃은 지워지는 것이 없어서 빨간 확인이 아니다', async () => {
  closeDialog();
  await render(<Settings />);
  await fireEvent.press(await screen.findByRole('button', { name: '로그아웃' }));
  const d = currentDialog() as { title: string; danger?: boolean };
  expect(d.title).toBe('로그아웃할까요?');
  expect(d.danger).toBeFalsy();
});

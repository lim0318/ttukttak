import { fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../src/components/LoginScreen';
import { currentSnack } from '../src/components/dialogs';

jest.mock('../src/api/auth', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

test('연동 전인 카카오와 Apple 버튼은 준비 중이라고 알린다', async () => {
  jest.useFakeTimers();
  await render(<LoginScreen />);
  screen.getByRole('button', { name: 'Google로 시작하기' });
  await fireEvent.press(screen.getByRole('button', { name: '카카오로 시작하기' }));
  expect(currentSnack()?.text).toBe('카카오 로그인은 준비 중이에요');
  await fireEvent.press(screen.getByRole('button', { name: 'Apple로 시작하기' }));
  expect(currentSnack()?.text).toBe('Apple 로그인은 준비 중이에요');
  jest.useRealTimers();
});

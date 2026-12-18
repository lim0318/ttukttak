import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';
import Add from '../src/app/(tabs)/add';

const mockRouter = { replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../src/components/TabBar', () => ({ useTabSpace: () => 0 }));
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn() }));

test('유튜브 찾기 버튼은 유튜브를 연다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  await render(<Add />);
  await fireEvent.press(screen.getByRole('button', { name: '유튜브에서 요리 영상 찾기' }));
  expect(open).toHaveBeenCalledWith('https://www.youtube.com');
});

test('복사한 유튜브 링크를 붙여넣으면 가져오기 화면으로 가고, 아니면 안내한다', async () => {
  (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('안녕');
  await render(<Add />);
  await fireEvent.press(screen.getByRole('button', { name: '복사한 링크 붙여넣기' }));
  await screen.findByText('복사한 글에 유튜브 링크가 없어요.');
  (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('https://youtu.be/dQw4w9WgXcQ');
  await fireEvent.press(screen.getByRole('button', { name: '복사한 링크 붙여넣기' }));
  expect(mockRouter.replace).toHaveBeenCalledWith('/analyze/dQw4w9WgXcQ');
});

import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';
import AddSheet from '../src/components/AddSheet';

const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn() }));

const sheet = (onClose = jest.fn()) => <AddSheet visible bottomInset={0} onClose={onClose} />;

test('유튜브 찾기를 누르면 유튜브를 열고 창을 닫는다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const onClose = jest.fn();
  await render(sheet(onClose));
  await fireEvent.press(screen.getByRole('button', { name: '유튜브에서 요리 영상 찾기' }));
  expect(open).toHaveBeenCalledWith('https://www.youtube.com');
  expect(onClose).toHaveBeenCalled();
});

test('복사한 유튜브 링크를 붙여넣으면 가져오기 화면으로 가고, 아니면 안내한다', async () => {
  const onClose = jest.fn();
  (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('안녕');
  await render(sheet(onClose));
  await fireEvent.press(screen.getByRole('button', { name: '복사한 링크 붙여넣기' }));
  await screen.findByText('복사한 글에 유튜브 링크가 없어요.');
  expect(onClose).not.toHaveBeenCalled();
  (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('https://youtu.be/dQw4w9WgXcQ');
  await fireEvent.press(screen.getByRole('button', { name: '복사한 링크 붙여넣기' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/analyze/dQw4w9WgXcQ');
  expect(onClose).toHaveBeenCalled();
});

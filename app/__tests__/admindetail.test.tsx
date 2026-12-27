import { fireEvent, render, screen } from '@testing-library/react-native';
import AdminDetail from '../src/app/admin/[videoId]';
import { adminDetail } from '../src/api/admin';
import DialogHost, { closeDialog, currentDialog } from '../src/components/dialogs';

const mockEdit = jest.fn(async () => 'ok');
jest.mock('../src/api/admin', () => ({
  adminDetail: jest.fn(async () => ({
    title: '두부조림', channel: '채널', saves: 0, ratingCount: 0, ratingAvg: 0, reportCount: 0, reports: [], verified: false,
    recipe: { durationSec: 100, dishName: '두부조림', ingredients: [{ name: '두부', amount: '1모' }], steps: [{ text: '굽는다', startSec: 10, endSec: 20 }] },
  })),
  adminEdit: () => mockEdit(),
  adminRemove: jest.fn(),
  adminVerify: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => ({ videoId: 'abcdefghijk' }),
  Stack: { Screen: () => null },
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

test('불러오지 못하면 알리고 다시 시도할 수 있다', async () => {
  (adminDetail as jest.Mock).mockResolvedValueOnce(null);
  await render(<AdminDetail />);
  await fireEvent.press(await screen.findByRole('button', { name: '다시 시도' }));
  await screen.findByDisplayValue('두부조림');
});

test('시간이 틀리면 긴 안내는 스낵바가 아니라 안내 창으로 뜨고, 저장하지 않는다', async () => {
  closeDialog();
  await render(
    <>
      <AdminDetail />
      <DialogHost />
    </>,
  );
  await fireEvent.changeText(await screen.findByDisplayValue('20'), '5');
  await fireEvent.press(screen.getByRole('button', { name: '수정 저장' }));
  expect(currentDialog()).toMatchObject({ kind: 'info', title: '1단계의 시간이 맞지 않아요' });
  screen.getByText('끝은 시작 뒤, 100초 안이어야 해요.');
  expect(mockEdit).not.toHaveBeenCalled();
});

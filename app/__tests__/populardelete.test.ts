import { adminRemove } from '../src/api/admin';
import { showConfirm, showMenu } from '../src/components/dialogs';
import { popularAdminMenu } from '../src/components/popularAdminMenu';

jest.mock('../src/api/admin', () => ({ adminRemove: jest.fn() }));
jest.mock('../src/components/dialogs', () => ({ showMenu: jest.fn(), showConfirm: jest.fn(), showSnack: jest.fn() }));

const item = { videoId: 'a', title: '두부구이', channel: 'c', ratingAvg: 0, ratingCount: 0, saves: 0 };
const confirm = () => {
  const removed = jest.fn();
  popularAdminMenu(item, removed);
  (showMenu as jest.Mock).mock.lastCall[0].items[0].onPress();
  return { removed, ask: (showConfirm as jest.Mock).mock.lastCall[0] };
};

test('한 번 더 묻고, 서버에서 지워졌을 때만 목록에서 뺀다', async () => {
  (adminRemove as jest.Mock).mockResolvedValueOnce(undefined).mockResolvedValueOnce(true);
  const { removed, ask } = confirm();
  expect(adminRemove).not.toHaveBeenCalled();
  await ask.onConfirm();
  expect(removed).not.toHaveBeenCalled();
  await ask.onConfirm();
  expect(removed).toHaveBeenCalledWith('a');
});

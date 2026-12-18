jest.mock('../src/api/call', () => ({ callAdmin: jest.fn(), callAnalyze: jest.fn() }));
import { callAdmin } from '../src/api/call';
import { adminQueue, whoami } from '../src/api/admin';

const call = callAdmin as jest.Mock;

test('운영자 여부와 계정 번호를 묻는다', async () => {
  call.mockResolvedValueOnce({ ok: true, admin: false, uid: 'u1' });
  expect(await whoami()).toEqual({ admin: false, uid: 'u1' });
  call.mockRejectedValueOnce(new Error('offline'));
  expect(await whoami()).toBeNull();
});

test('운영자가 아니면 목록이 비어 있다(undefined)', async () => {
  call.mockResolvedValueOnce({ ok: false, code: 'forbidden' });
  expect(await adminQueue()).toBeUndefined();
  call.mockResolvedValueOnce({ ok: true, result: [{ videoId: 'a' }] });
  expect(await adminQueue()).toEqual([{ videoId: 'a' }]);
});

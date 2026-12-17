import { requestAnalysis } from '../src/api/analyze';
import { errorMessage } from '../src/flow/messages';

jest.mock('../src/api/model', () => ({ generate: jest.fn() }));

const ask = (status: number) =>
  requestAnalysis('aaaaaaaaaaa', new AbortController().signal, {
    fetch: (async () => ({ ok: false, status })) as unknown as typeof fetch,
    generate: jest.fn(),
  });

test('401 은 퍼가기를 막은 영상으로 따로 알려준다', async () => {
  await expect(ask(401)).rejects.toMatchObject({ code: 'no_embed' });
  expect(errorMessage('no_embed')).toContain('다른 앱에서');
});
test.each([403, 404])('%d 은 볼 수 없는 영상', async status => {
  await expect(ask(status)).rejects.toMatchObject({ code: 'not_public' });
});

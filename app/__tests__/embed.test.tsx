import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { requestAnalysis } from '../src/api/analyze';
import CookView from '../src/components/CookView';
import type { Recipe } from '../src/shared/recipe';

jest.mock('../src/api/model', () => ({ generate: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));

const output = JSON.stringify({
  isCooking: true, durationSec: 78, dishName: '마라로제 파스타', ingredients: [{ name: '면' }],
  steps: [{ text: '삶는다', ingredients: ['면'], startSec: 12, endSec: 20 }],
});
const ask = (status: number, generate = jest.fn(async () => output)) =>
  requestAnalysis('aaaaaaaaaaa', new AbortController().signal, {
    fetch: (async () => ({ ok: false, status })) as unknown as typeof fetch,
    generate,
  });

test('퍼가기가 막힌 영상은 글 레시피로 저장한다', async () => {
  await expect(ask(401)).resolves.toMatchObject({ noEmbed: true, title: '마라로제 파스타', channel: '' });
});
test('퍼가기가 막힌 것처럼 보였는데 영상을 못 읽으면 볼 수 없는 영상', async () => {
  const fail = jest.fn(async () => { throw Object.assign(new Error('x'), { customErrorData: { status: 403 } }); });
  await expect(ask(401, fail)).rejects.toMatchObject({ code: 'not_public' });
});
test.each([403, 404])('%d 은 볼 수 없는 영상', async status => {
  await expect(ask(status)).rejects.toMatchObject({ code: 'not_public' });
});

test('요리 화면은 반복이 안 되는 이유를 알리고 그 장면을 유튜브에서 연다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const recipe: Recipe = { ...JSON.parse(output), videoId: 'aaaaaaaaaaa', title: '마라로제 파스타', channel: '', createdAt: 1, noEmbed: true };
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  screen.getByText(/구간 반복이 안 돼요/);
  await fireEvent.press(screen.getByRole('button', { name: '이 장면 유튜브에서 보기' }));
  expect(open).toHaveBeenCalledWith('https://youtu.be/aaaaaaaaaaa?t=12');
  expect(screen.queryByRole('button', { name: '1배속' })).toBeNull();
  expect(screen.queryByRole('button', { name: '시작 +2초' })).toBeNull();
});

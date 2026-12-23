import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { requestAnalysis } from '../src/api/analyze';
import CookView from '../src/components/CookView';
import type { Recipe } from '../src/shared/recipe';

jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));

const output = JSON.stringify({
  isCooking: true, durationSec: 78, dishName: '마라로제 파스타', ingredients: [{ name: '면' }],
  steps: [{ text: '삶는다', ingredients: ['면'], startSec: 12, endSec: 20 }],
});
test('서버가 퍼가기가 막힌 영상을 글 레시피로 주면 그대로 저장한다', async () => {
  const payload = { ok: true as const, fromCache: false, recipe: { ...JSON.parse(output), videoId: 'aaaaaaaaaaa', title: '마라로제 파스타', channel: '', noEmbed: true } };
  await expect(
    requestAnalysis('aaaaaaaaaaa', new AbortController().signal, { call: async () => payload }),
  ).resolves.toMatchObject({ noEmbed: true, title: '마라로제 파스타', channel: '' });
});

test('요리 화면은 반복이 안 되는 이유를 알리고 그 장면을 유튜브에서 연다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const recipe: Recipe = { ...JSON.parse(output), videoId: 'aaaaaaaaaaa', title: '마라로제 파스타', channel: '', createdAt: 1, noEmbed: true };
  await render(<CookView recipe={recipe} onChange={() => {}} />);
  screen.getByText('이 영상은 유튜브에서만 재생돼요.');
  await fireEvent.press(screen.getByRole('button', { name: '이 장면 유튜브에서 보기' }));
  expect(open).toHaveBeenCalledWith('https://youtu.be/aaaaaaaaaaa?t=12');
  expect(screen.queryByRole('button', { name: /재생 속도/ })).toBeNull();
  expect(screen.queryByRole('button', { name: '시작 +2초' })).toBeNull();
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { emitSpeech } from '../__mocks__/expo-speech-recognition';
import { Vibration } from 'react-native';
import CookView from '../src/components/CookView';
import { closeDialog, currentDialog, type Dialog } from '../src/components/dialogs';
import type { Recipe } from '../src/shared/recipe';

jest.mock('react-native-webview', () => ({ WebView: () => null }));

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }, { name: '쪽파' }],
  steps: [
    { text: '두부를 썬다', details: ['1cm 두께'], ingredients: ['두부'], startSec: 1, endSec: 20 },
    { text: '굽는다', ingredients: ['쪽파'], startSec: 18, endSec: 100 },
    { text: '담는다', ingredients: [], startSec: 30, endSec: 40 },
  ],
};

test('walks through the steps and shows details', async () => {
  const onFinish = jest.fn();
  await render(<CookView recipe={recipe} onChange={() => {}} onFinish={onFinish} />);
  screen.getByText('3단계 중 1단계');
  screen.getByText('두부를 썬다');
  screen.getByText('• 1cm 두께');
  screen.getByRole('checkbox', { name: '두부 1모' });
  expect(screen.getByRole('button', { name: '이전' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: '다음 단계' }));
  screen.getByText('3단계 중 2단계');
  screen.getByRole('checkbox', { name: '쪽파 (분량 안 나옴)' });
  await fireEvent.press(screen.getByRole('button', { name: '다음 단계' }));
  // 마지막 단계에서는 "다음" 대신 끝내는 버튼이 나온다.
  expect(screen.queryByRole('button', { name: '다음 단계' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '다 만들었어요' }));
  expect(onFinish).toHaveBeenCalledTimes(1);
});
test('마이크를 켜면 말로 단계를 넘기고, 끄면 듣지 않는다', async () => {
  await render(<CookView recipe={{ ...recipe, videoId: 'voicevoice1' }} onChange={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '말로 넘기기 켜기' }));
  expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'ko-KR' }));
  const say = (transcript: string) => act(async () => emitSpeech('result', { isFinal: true, results: [{ transcript }] }));
  await say('다음');
  screen.getByText('3단계 중 2단계');
  await say('이전');
  screen.getByText('3단계 중 1단계');
  await fireEvent.press(screen.getByRole('button', { name: '말로 넘기기 끄기' }));
  expect(ExpoSpeechRecognitionModule.abort).toHaveBeenCalled();
  await say('다음');
  screen.getByText('3단계 중 1단계');
});

test('처음에는 말풍선으로 알리고, 처음 켤 때는 설명 창에서 확인받은 뒤 듣는다', async () => {
  (ExpoSpeechRecognitionModule.start as jest.Mock).mockClear();
  const onAgree = jest.fn();
  await render(<CookView recipe={{ ...recipe, videoId: 'voicevoice2' }} onChange={() => {}} voiceTip askVoice onVoiceAgree={onAgree} />);
  screen.getByText('손 안 대고 말로 넘겨 보세요');
  await fireEvent.press(screen.getByRole('button', { name: '말로 넘기기 켜기' }));
  expect(ExpoSpeechRecognitionModule.start).not.toHaveBeenCalled();
  const dialog = currentDialog() as Extract<Dialog, { kind: 'confirm' }>;
  expect(dialog.message).toContain('구글');
  await act(async () => {
    closeDialog();
    dialog.onConfirm();
  });
  expect(onAgree).toHaveBeenCalled();
  expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalled();
  screen.getByText('듣는 중');
  screen.getByText('말로 넘기는 중');
  expect(screen.queryByText('손 안 대고 말로 넘겨 보세요')).toBeNull();
});

test('첫 후보가 빗나가도 다음 후보의 명령을 따르고, 알아들으면 진동한다', async () => {
  const buzz = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  // 테스트 설정에서 이미 가짜라 앞 테스트의 호출이 남아 있다.
  buzz.mockClear();
  await render(<CookView recipe={{ ...recipe, videoId: 'voicevoice3' }} onChange={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '말로 넘기기 켜기' }));
  expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(expect.objectContaining({ maxAlternatives: 5 }));
  await act(async () => emitSpeech('result', { isFinal: true, results: [{ transcript: '다움' }, { transcript: '다음' }] }));
  screen.getByText('3단계 중 2단계');
  expect(buzz).toHaveBeenCalledTimes(1);
  await act(async () => emitSpeech('result', { isFinal: true, results: [{ transcript: '배고파' }] }));
  expect(buzz).toHaveBeenCalledTimes(1);
  buzz.mockRestore();
});

test('알아들은 말은 카드에서 1초 동안 알려 준다', async () => {
  await render(<CookView recipe={{ ...recipe, videoId: 'voicevoice4' }} onChange={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '말로 넘기기 켜기' }));
  jest.useFakeTimers();
  await act(async () => emitSpeech('result', { isFinal: true, results: [{ transcript: '다음 단계' }] }));
  screen.getByText('“다음” 알아들었어요');
  await act(async () => jest.advanceTimersByTime(1100));
  expect(screen.queryByText('“다음” 알아들었어요')).toBeNull();
  screen.getByText('듣는 중');
  jest.useRealTimers();
});

test('nudging the start reports the changed recipe', async () => {
  const onChange = jest.fn();
  await render(<CookView recipe={recipe} onChange={onChange} />);
  await fireEvent.press(screen.getByRole('button', { name: '장면 맞추기' }));
  await fireEvent.press(screen.getByRole('button', { name: '시작 +2초' }));
  expect(onChange.mock.calls[0][0].steps[0].startSec).toBe(3);
});
test('인분 배수를 재료에 반영한다', async () => {
  await render(<CookView recipe={recipe} onChange={() => {}} factor={2} />);
  screen.getByRole('checkbox', { name: '두부 2모' });
});

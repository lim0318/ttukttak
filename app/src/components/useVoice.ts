import { ExpoSpeechRecognitionModule as Speech } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import { parseCommand, type Command } from '../flow/voiceCommand';
import { showSnack } from './dialogs';

/** 잇달아 이만큼 실패하면 그만둔다. */
const MAX_ERRORS = 5;

/** 켜 둔 동안 마이크를 듣고 알아들은 명령을 알려 준다. */
export function useVoice(onCommand: (command: Command) => void) {
  const [listening, setListening] = useState(false);
  const handler = useRef(onCommand);
  handler.current = onCommand;

  useEffect(() => {
    if (!listening) return;
    let errors = 0;
    let again: ReturnType<typeof setTimeout> | undefined;
    const start = () =>
      Speech.start({
        lang: 'ko-KR',
        interimResults: false,
        // 첫 후보가 빗나가도 다른 후보에서 명령을 찾는다.
        maxAlternatives: 5,
        // 안드로이드 12 이하는 이어 듣기가 없어서 끝날 때마다 다시 켠다.
        continuous: Platform.OS !== 'android' || Number(Platform.Version) >= 33,
        contextualStrings: ['다음', '이전', '타이머', '멈춰', '재생'],
      });
    const stop = (message: string) => {
      showSnack(message);
      setListening(false);
    };
    const subs = [
      Speech.addListener('result', event => {
        if (!event.isFinal) return;
        errors = 0;
        const command = event.results.map(r => parseCommand(r.transcript)).find(c => c !== null);
        if (!command) return;
        // 화면을 안 봐도 알아들은 것을 알 수 있게 떤다.
        Vibration.vibrate(60);
        handler.current(command);
      }),
      Speech.addListener('error', event => {
        if (event.error === 'not-allowed') stop('마이크 권한이 필요해요');
        // 아무 말이 없던 것은 실패가 아니다.
        else if (event.error !== 'no-speech' && event.error !== 'aborted' && ++errors >= MAX_ERRORS) stop('이 휴대폰에서는 음성을 알아듣지 못했어요');
      }),
      Speech.addListener('end', () => {
        again = setTimeout(start, 300);
      }),
    ];
    start();
    return () => {
      clearTimeout(again);
      subs.forEach(s => s.remove());
      Speech.abort();
    };
  }, [listening]);

  const toggle = async () => {
    if (listening) return setListening(false);
    const { granted } = await Speech.requestPermissionsAsync();
    if (granted) setListening(true);
    else showSnack('마이크 권한이 필요해요');
  };

  return { listening, toggle };
}

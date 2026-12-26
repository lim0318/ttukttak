import { parseCommand } from '../src/flow/voiceCommand';

test('짧게 말한 명령을 알아듣는다', () => {
  expect(parseCommand('다음')).toBe('next');
  expect(parseCommand('다음 단계')).toBe('next');
  expect(parseCommand('넘겨 줘')).toBe('next');
  expect(parseCommand('뚝딱 다음')).toBe('next');
  expect(parseCommand('이전')).toBe('prev');
  // 장면은 알아서 반복되므로 "다시"는 명령이 아니다.
  expect(parseCommand('다시')).toBeNull();
  expect(parseCommand('타이머 시작')).toBe('timer');
  expect(parseCommand('멈춰')).toBe('pause');
  expect(parseCommand('재생')).toBe('play');
});

test('긴 말 속에 섞인 낱말은 명령이 아니다', () => {
  expect(parseCommand('다음에는 양파를 넣어 볼까')).toBeNull();
  expect(parseCommand('이전에 먹은 거')).toBeNull();
  expect(parseCommand('')).toBeNull();
});

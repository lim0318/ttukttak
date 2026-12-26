type Listener = (event: any) => void;
const listeners: Record<string, Set<Listener>> = {};

/** 테스트에서 음성 인식 이벤트를 흉내 낸다. */
export const emitSpeech = (name: string, event: unknown = {}) => listeners[name]?.forEach(fn => fn(event));

export const ExpoSpeechRecognitionModule = {
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  start: jest.fn(),
  abort: jest.fn(),
  addListener: jest.fn((name: string, fn: Listener) => {
    (listeners[name] ??= new Set()).add(fn);
    return { remove: () => listeners[name].delete(fn) };
  }),
};

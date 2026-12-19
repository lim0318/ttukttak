const mockCalls: string[] = [];
let mockUser: unknown = null;
const mockInvoke = jest.fn(async (input: unknown) => {
  mockCalls.push('call');
  return { data: { ok: true, input } };
});
const mockInit = jest.fn(async () => void mockCalls.push('appCheck'));

jest.mock('@react-native-firebase/app', () => ({ getApp: () => ({}) }));
jest.mock('@react-native-firebase/app-check', () => ({
  initializeAppCheck: (...a: unknown[]) => (mockInit as any)(...a),
  ReactNativeFirebaseAppCheckProvider: class { configure() {} },
}));
jest.mock('@react-native-firebase/auth', () => ({
  getAuth: () => ({ get currentUser() { return mockUser; } }),
}));
jest.mock('@react-native-firebase/functions', () => ({
  getFunctions: () => ({}),
  httpsCallable: () => (input: unknown) => mockInvoke(input),
}));

import { callAnalyze } from '../src/api/call';

beforeEach(() => {
  mockCalls.length = 0;
  mockUser = null;
  jest.clearAllMocks();
});

test('sets up app check, then calls the server as the signed-in user', async () => {
  mockUser = { uid: 'google-user' };
  const r = await callAnalyze('aaaaaaaaaaa');
  expect(mockCalls).toEqual(['appCheck', 'call']);
  expect(r).toMatchObject({ ok: true });
  expect(mockInvoke).toHaveBeenCalledWith({ videoId: 'aaaaaaaaaaa' });
});

test('does not call the server when signed out', async () => {
  await expect(callAnalyze('aaaaaaaaaaa')).rejects.toMatchObject({ code: 'auth/signed-out' });
  expect(mockInvoke).not.toHaveBeenCalled();
});

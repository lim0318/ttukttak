const mockCalls: string[] = [];
let mockUser: unknown = null;
const mockSignIn = jest.fn(async () => {
  mockCalls.push('signIn');
  mockUser = { uid: 'anon' };
});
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
  signInAnonymously: () => mockSignIn(),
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

test('signs in anonymously before the first call, after setting up app check', async () => {
  const r = await callAnalyze('aaaaaaaaaaa');
  expect(mockCalls).toEqual(['appCheck', 'signIn', 'call']);
  expect(r).toMatchObject({ ok: true });
  expect(mockInvoke).toHaveBeenCalledWith({ videoId: 'aaaaaaaaaaa' });
});

test('does not sign in again when already signed in', async () => {
  mockUser = { uid: 'anon' };
  await callAnalyze('aaaaaaaaaaa');
  expect(mockSignIn).not.toHaveBeenCalled();
  expect(mockCalls).toEqual(['call']);
});

test('a failed sign-in stops the call and the error reaches the caller', async () => {
  mockSignIn.mockRejectedValueOnce(Object.assign(new Error('no'), { code: 'auth/network-request-failed' }));
  await expect(callAnalyze('aaaaaaaaaaa')).rejects.toMatchObject({ code: 'auth/network-request-failed' });
  expect(mockInvoke).not.toHaveBeenCalled();
});

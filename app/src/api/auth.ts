import { getApp } from '@react-native-firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signOut } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { useEffect, useState } from 'react';

// 구글 로그인용 웹 클라이언트 ID. Firebase 콘솔에서 Google 로그인을 켜면 google-services.json 에 들어간다.
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
let configured = false;
function configure() {
  if (configured) return;
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  configured = true;
}

/** 로그인 상태. 'loading' 은 앱이 저장된 계정을 확인하는 짧은 동안이다. 예전 익명 계정은 로그인 안 한 것으로 본다. */
export type AuthState = 'loading' | 'out' | 'in';

export function useAuthState(): AuthState {
  const [state, setState] = useState<AuthState>('loading');
  useEffect(
    () => onAuthStateChanged(getAuth(getApp()), user => setState(user && !user.isAnonymous ? 'in' : 'out')),
    [],
  );
  return state;
}

/** 로그인한 내 계정 번호. 모르면 ''. */
export function myUid(): string {
  try {
    return getAuth(getApp()).currentUser?.uid ?? '';
  } catch {
    return '';
  }
}

export type SignInResult = 'ok' | 'cancelled' | 'failed';

/** 구글 계정을 골라 Firebase 에 로그인한다. 사용자가 창을 닫으면 'cancelled'. */
export async function signInWithGoogle(): Promise<SignInResult> {
  try {
    configure();
    await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (res.type !== 'success') return 'cancelled';
    const idToken = res.data.idToken;
    if (!idToken) return 'failed';
    await signInWithCredential(getAuth(getApp()), GoogleAuthProvider.credential(idToken));
    return 'ok';
  } catch {
    return 'failed';
  }
}

export async function signOutAll(): Promise<void> {
  try {
    configure();
    await GoogleSignin.signOut();
  } catch {
    // 구글 쪽 로그아웃이 안 돼도 앱 로그아웃은 한다.
  }
  await signOut(getAuth(getApp()));
}

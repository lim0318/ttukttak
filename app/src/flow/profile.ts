import { useSyncExternalStore } from 'react';

// 아래 막대와 프로필 화면이 같은 이름·사진을 보도록 들고 있는다.
export type Profile = { name: string; photo: string };

let current: Profile = { name: '', photo: '' };
const listeners = new Set<() => void>();

export const getProfile = (): Profile => current;

export function publishProfile(next: Profile): void {
  if (next.name === current.name && next.photo === current.photo) return;
  current = next;
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useProfile = (): Profile => useSyncExternalStore(subscribe, getProfile);

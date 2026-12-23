import { useSyncExternalStore } from 'react';

// 보고 있는 화면 밖에서 레시피가 되살아났을 때(되돌리기) 목록이 다시 읽게 알린다.
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function recipesChanged() {
  version += 1;
  listeners.forEach(l => l());
}

export const useRecipesVersion = (): number => useSyncExternalStore(subscribe, () => version);

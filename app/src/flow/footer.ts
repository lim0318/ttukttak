import { useSyncExternalStore } from 'react';

// 탭 화면이 아래 막대 위에 고정 버튼을 띄웠는지. 띄우면 스낵바와 타이머 줄이 그 위로 올라간다.
let shown = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const getFooter = () => shown;
export function setFooter(next: boolean) {
  if (shown === next) return;
  shown = next;
  listeners.forEach(l => l());
}
export const useFooter = () => useSyncExternalStore(subscribe, getFooter, getFooter);

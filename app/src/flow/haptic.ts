import { selectionAsync } from 'expo-haptics';

/** 체크나 하트처럼 상태가 바뀌는 누름에 손끝으로 톡 알린다. 타이머 끝의 긴 진동은 flow/timers 에 따로 있다. */
export function tick() {
  selectionAsync()?.catch(() => {});
}

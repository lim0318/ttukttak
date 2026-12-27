import { ImpactFeedbackStyle, NotificationFeedbackType, impactAsync, notificationAsync, selectionAsync } from 'expo-haptics';

// 진동은 뜻이 있는 순간에만 쓴다. 진동이 없는 기기나 실패는 조용히 넘긴다. 타이머 끝의 긴 진동은 flow/timers 에 따로 있다.

/** 체크나 하트, 별점처럼 상태가 바뀌는 누름에 손끝으로 톡 알린다. */
export function tick() {
  selectionAsync()?.catch(() => {});
}

/** 요리를 다 만든 것처럼 일을 끝냈을 때 */
export function cheer() {
  notificationAsync?.(NotificationFeedbackType?.Success)?.catch(() => {});
}

/** 지우기 전에 한 번 더 묻는 창이 뜰 때 */
export function warn() {
  notificationAsync?.(NotificationFeedbackType?.Warning)?.catch(() => {});
}

/** 아래 창을 끌어 닫는 순간, 켜는 화면의 "뚝", "딱"처럼 아주 약하게 */
export function soft() {
  impactAsync?.(ImpactFeedbackStyle?.Light)?.catch(() => {});
}

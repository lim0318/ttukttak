import * as Notifications from 'expo-notifications';
import { AppState, Vibration } from 'react-native';

export type Timer = { id: number; label: string; endsAt: number; left: number; notice?: Promise<string | null> };

// 앱을 보고 있을 때도 알림이 소리를 내게 한다.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

let timers: Timer[] = [];
let nextId = 1;
let ticking: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

export const getTimers = () => timers;
export function subscribeTimers(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function publish(next: Timer[]) {
  timers = next;
  if (!timers.some(t => t.left > 0) && ticking !== undefined) {
    clearInterval(ticking);
    ticking = undefined;
  }
  listeners.forEach(l => l());
}

const content = (label: string) => ({ title: '타이머가 끝났어요', body: label, sound: true });

async function cancelNotice(timer: Timer) {
  const notice = await timer.notice;
  if (notice) await Notifications.cancelScheduledNotificationAsync(notice);
}

// 앱을 보고 있을 때는 예약한 알림을 거두고 바로 울린다.
async function ring(timer: Timer) {
  await cancelNotice(timer);
  if (await timer.notice) {
    await Notifications.scheduleNotificationAsync({ content: content(timer.label), trigger: { channelId: 'timer' } });
  }
}

function tick() {
  const done: Timer[] = [];
  const next = timers.map(t => {
    const left = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
    if (t.left > 0 && left === 0) done.push(t);
    return { ...t, left };
  });
  if (done.length && AppState.currentState !== 'background') {
    Vibration.vibrate([0, 600, 300, 600, 300, 600]);
    done.forEach(t => ring(t).catch(() => {}));
  }
  publish(next);
}

// 앱 밖에 있어도 알 수 있게 알림을 예약한다. 허락하지 않으면 앱 안에서만 알려준다.
async function schedule(label: string, seconds: number): Promise<string | null> {
  try {
    await Notifications.setNotificationChannelAsync('timer', { name: '타이머', importance: Notifications.AndroidImportance.HIGH });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: content(label),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'timer' },
    });
  } catch {
    return null;
  }
}

export function startTimer(label: string, seconds: number) {
  const timer: Timer = { id: nextId++, label, endsAt: Date.now() + seconds * 1000, left: seconds };
  timer.notice = schedule(label, seconds);
  ticking ??= setInterval(tick, 500);
  publish([...timers, timer]);
}

export function cancelTimer(id: number) {
  const timer = timers.find(t => t.id === id);
  if (timer && timer.left > 0) cancelNotice(timer).catch(() => {});
  publish(timers.filter(t => t.id !== id));
}

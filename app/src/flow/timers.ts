import * as Notifications from 'expo-notifications';
import { AppState, Vibration } from 'react-native';

/** 어느 요리의 타이머인지. 요리 화면 밖의 타이머 줄에서 이름을 보여 주고 그 화면으로 보낼 때 쓴다. */
export type TimerSource = { videoId: string; dish: string };
export type Timer = { id: number; label: string; endsAt: number; left: number; notice?: Promise<string | null> } & Partial<TimerSource>;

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

// 앱 밖의 알림에서도 어느 요리의 몇 단계인지 알 수 있게 요리 이름을 앞에 붙인다.
const content = (label: string, dish?: string) => ({ title: '타이머가 끝났어요', body: dish ? `${dish} ${label}` : label, sound: true });

async function cancelNotice(timer: Timer) {
  const notice = await timer.notice;
  if (notice) await Notifications.cancelScheduledNotificationAsync(notice);
}

// 앱을 보고 있을 때는 예약한 알림을 거두고 바로 울린다.
async function ring(timer: Timer) {
  await cancelNotice(timer);
  if (await timer.notice) {
    await Notifications.scheduleNotificationAsync({ content: content(timer.label, timer.dish), trigger: { channelId: 'timer' } });
  }
}

const buzz = () => Vibration.vibrate([0, 600, 300, 600, 300, 600]);

// 앱 밖에 있는 동안 끝난 타이머는 예약한 알림이 이미 알렸으므로 돌아와서 또 울리지 않는다.
async function finish(timer: Timer) {
  // 정시에 끝난 것은 기다리지 않고 바로 진동한다.
  if (Date.now() - timer.endsAt > 3000) {
    if (await timer.notice) return;
  }
  buzz();
  await ring(timer);
}

function tick() {
  const done: Timer[] = [];
  const next = timers.map(t => {
    const left = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
    if (t.left > 0 && left === 0) done.push(t);
    return { ...t, left };
  });
  if (done.length && AppState.currentState !== 'background') {
    done.forEach(t => finish(t).catch(() => {}));
  }
  // 남은 초가 바뀔 때만 알린다. 0.5초마다 알리면 화면들이 계속 다시 그려진다.
  if (next.some((t, i) => t.left !== timers[i].left)) publish(next);
}

// 앱 밖에 있어도 알 수 있게 알림을 예약한다. 허락하지 않으면 앱 안에서만 알려준다.
async function schedule(message: ReturnType<typeof content>, seconds: number): Promise<string | null> {
  try {
    await Notifications.setNotificationChannelAsync('timer', { name: '타이머', importance: Notifications.AndroidImportance.HIGH });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: message,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'timer' },
    });
  } catch {
    return null;
  }
}

export function startTimer(label: string, seconds: number, from?: TimerSource) {
  const timer: Timer = { id: nextId++, label, endsAt: Date.now() + seconds * 1000, left: seconds, ...from };
  timer.notice = schedule(content(label, from?.dish), seconds);
  ticking ??= setInterval(tick, 500);
  publish([...timers, timer]);
}

/** 지운 타이머를 되돌린다. 끝나는 시각은 그대로다. */
export function restoreTimer(timer: Timer) {
  if (timers.some(t => t.id === timer.id)) return;
  const left = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
  const notice = left > 0 ? schedule(content(timer.label, timer.dish), left) : Promise.resolve(null);
  ticking ??= setInterval(tick, 500);
  publish([...timers, { ...timer, left, notice }].sort((a, b) => a.id - b.id));
}

export function cancelTimer(id: number) {
  const timer = timers.find(t => t.id === id);
  if (timer && timer.left > 0) cancelNotice(timer).catch(() => {});
  publish(timers.filter(t => t.id !== id));
}

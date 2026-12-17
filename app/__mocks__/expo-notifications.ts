export const scheduleNotificationAsync = jest.fn(async () => 'n1');
export const cancelScheduledNotificationAsync = jest.fn(async () => {});
export const requestPermissionsAsync = jest.fn(async () => ({ granted: true }));
export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn(async () => {});
export const AndroidImportance = { HIGH: 4 };
export const SchedulableTriggerInputTypes = { TIME_INTERVAL: 'timeInterval' };

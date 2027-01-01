import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Reminder } from '../domain/reminder';
import { SOUND } from './restAlert';

const CHANNEL = 'training';
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
const id = (day: number) => `training-${day}`;

export async function mayNotify(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted || !ask || !canAskAgain) return granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function apply({ on, days, hour, minute }: Reminder): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Trainingserinnerung',
    importance: Notifications.AndroidImportance.HIGH,
  });
  for (const day of ALL_DAYS) await Notifications.cancelScheduledNotificationAsync(id(day));
  if (!on) return;
  for (const day of days)
    await Notifications.scheduleNotificationAsync({
      identifier: id(day),
      content: { title: 'Zeit für dein Training', body: 'Tippe hier, um loszulegen.', ...SOUND },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        // Expo counts from Sunday, 1.
        weekday: (day % 7) + 1, hour, minute, channelId: CHANNEL,
      },
    });
}

let queue = Promise.resolve();

/** Replaces the scheduled reminders. Quick changes run one after the other, so the last one wins. */
export function scheduleReminder(reminder: Reminder): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  const run = queue.then(() => apply(reminder));
  queue = run.catch(() => {});
  return run;
}

/** Calls back when the user taps a reminder while the app is running. Returns how to stop that. */
export function onReminderOpened(open: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener(({ notification }) => {
    if (notification.request.identifier.startsWith('training-')) open();
  });
  return () => sub.remove();
}

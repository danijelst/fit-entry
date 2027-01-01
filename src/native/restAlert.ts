import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import { SILENT_MOTOR } from './device';

const CHANNEL = 'rest';
const ID = 'rest-timer';

/** Android takes the sound from the channel. */
export const SOUND = Platform.OS === 'ios' ? { sound: 'default' } : {};

/** While the app is open, the rest screen itself vibrates. On an iPad, which cannot, the notification has to be heard. */
export function setUpRestAlert(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: SILENT_MOTOR, shouldShowList: false, shouldPlaySound: SILENT_MOTOR, shouldSetBadge: false,
    }),
  });
}

/** Alerts at the given time even when the phone is locked. The timer works without the permission too. */
export async function scheduleRestAlert(at: number, next: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Pausentimer',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    // The next exercise is workout data and stays hidden on the lock screen.
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
  let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted && canAskAgain) ({ granted } = await Notifications.requestPermissionsAsync());
  if (!granted || at <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: 'Pause vorbei', body: `Weiter mit ${next}`, ...SOUND },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL, delivery: 'alarmClock',
    },
  });
}

export async function cancelRestAlert(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(ID);
  await Notifications.dismissNotificationAsync(ID);
}

/** Signals something while the app is open. */
export function alertNow(title: string): void {
  if (!SILENT_MOTOR) return Vibration.vibrate([0, 400, 200, 400]);
  void Notifications.scheduleNotificationAsync({ content: { title, ...SOUND }, trigger: null }).catch(() => {});
}

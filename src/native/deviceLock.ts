import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

/** False when the phone has no fingerprint, face or passcode. A lock could then never be opened. */
export async function canLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

export async function authenticate(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage, cancelLabel: 'Abbrechen', disableDeviceFallback: false,
  });
  return result.success;
}

/** Hides the content in the app switcher. On Android this also blocks screenshots. */
export async function setScreenPrivacy(on: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'ios')
    await (on ? ScreenCapture.enableAppSwitcherProtectionAsync() : ScreenCapture.disableAppSwitcherProtectionAsync());
  else await (on ? ScreenCapture.preventScreenCaptureAsync() : ScreenCapture.allowScreenCaptureAsync());
}

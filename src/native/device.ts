import { Platform } from 'react-native';

/** What the texts call the device. All three are neuter, so the sentences around them fit. */
export const DEVICE = Platform.OS !== 'ios' ? 'Handy' : Platform.isPad ? 'iPad' : 'iPhone';
export const HEALTH = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
/** An iPad cannot vibrate, so it has to make a sound instead. */
export const SILENT_MOTOR = Platform.OS === 'ios' && Platform.isPad;

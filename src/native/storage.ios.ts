import { requireNativeModule } from 'expo';

const PrivateStorage = requireNativeModule<{ directory(): string; excludeFromBackup(uri: string): void }>('PrivateStorage');

/** Not in "Documents", because the Files app shows that folder for the automatic backups. */
export const databaseDirectory = (): string => decodeURI(PrivateStorage.directory()).replace(/^file:\/\//, '').replace(/\/$/, '');
export const excludeFromBackup = (uri: string): void => PrivateStorage.excludeFromBackup(uri);

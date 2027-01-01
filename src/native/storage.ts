import { defaultDatabaseDirectory } from 'expo-sqlite';

/** Folder of the database. On Android the manifest keeps it out of backups, see plugins/withPrivateData.js. */
export const databaseDirectory = (): string => String(defaultDatabaseDirectory);
export const excludeFromBackup = (_uri: string): void => {};

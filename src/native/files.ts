import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const MAX_BYTES = 20 * 1024 * 1024;
const outbox = () => new Directory(Paths.cache, 'backup');

export class FileTooLargeError extends Error {}

/** Lets the user pick a file and returns its text. The app's temporary copy is deleted right away. */
export async function pickTextFile(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0].uri);
  try {
    if (file.size > MAX_BYTES) throw new FileTooLargeError();
    return await file.text();
  } finally {
    file.delete();
  }
}

/** Opens the share dialog. Android does not report whether the user finished it. */
export async function shareTextFile(name: string, content: string): Promise<void> {
  clearOutbox();
  const dir = outbox();
  dir.create();
  const file = new File(dir, name);
  file.create();
  file.writeSync(content);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle: 'Sicherung speichern' });
}

/** Encrypted files of earlier shares. They must outlive the share dialog, so this runs at the next start. */
export function clearOutbox(): void {
  const dir = outbox();
  if (dir.exists) dir.delete();
}

import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { AutoBackup, Interval } from '../data/autoBackup';
import { BACKUP_EXTENSION, type BackupContent, BackupError, createBackup, MIN_PASSWORD, openBackup } from '../data/backup';
import type { ParsedImport } from '../data/webImport';
import { formatLong, toIsoDate } from '../domain/dates';
import { plural } from '../domain/format';
import { BACKUP_PLACE, enableAutoBackup } from '../native/autoBackup';
import { backupCrypto } from '../native/backupCrypto';
import { DEVICE } from '../native/device';
import { shareTextFile } from '../native/files';
import { useApp } from '../ui/app';
import { Button, Field, Segments } from '../ui/controls';
import { Text } from '../ui/Text';
import { usePalette } from '../ui/theme';

const password = {
  secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false, autoComplete: 'off', importantForAutofill: 'no',
} as const;

const range = (first: string | null, last: string | null) =>
  !first || !last ? '' : first === last ? ` vom ${formatLong(first)}` : ` vom ${formatLong(first)} bis ${formatLong(last)}`;

const ErrorText = ({ children }: { children: string }) => {
  const p = usePalette();
  return children ? <Text weight="semibold" color={p.markA} accessibilityLiveRegion="assertive">{children}</Text> : null;
};

const passwordProblem = (first: string, second: string) =>
  [...first].length < MIN_PASSWORD ? `Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`
    : first !== second ? 'Die beiden Passwörter sind verschieden.' : '';

export function CreateBackupSheet() {
  const { repo, changed, closeSheet, toast } = useApp();
  const p = usePalette();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    const problem = passwordProblem(first, second);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const now = new Date();
      const file = await createBackup(repo.dump(), first, backupCrypto, now);
      await shareTextFile(`fit-entry-${toIsoDate(now)}.${BACKUP_EXTENSION}`, file);
      repo.setSetting('last_backup_at', now.toISOString());
      changed();
      closeSheet();
      toast('Sicherung erstellt');
    } catch {
      setError('Die Sicherung konnte nicht erstellt werden.');
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <Text color={p.soft}>Nur mit diesem Passwort lässt sich die Datei wieder öffnen. Es kann nicht zurückgesetzt werden, also bewahre es sicher auf.</Text>
      <Field label={`Passwort, mindestens ${MIN_PASSWORD} Zeichen`} value={first} onChangeText={setFirst} editable={!busy} {...password} />
      <Field label="Passwort wiederholen" value={second} onChangeText={setSecond} editable={!busy} {...password} />
      <ErrorText>{error}</ErrorText>
      {busy ? <ActivityIndicator size="large" color={p.A} style={{ minHeight: 52 }} /> : <Button kind="primary" label="Weiter zum Speichern" onPress={() => void create()} />}
    </View>
  );
}

export const INTERVALS: { value: Interval; label: string }[] = [{ value: 'daily', label: 'Täglich' }, { value: 'weekly', label: 'Wöchentlich' }];

export function AutoBackupSheet() {
  const { repo, changed, closeSheet, toast } = useApp();
  const p = usePalette();
  const [interval, choose] = useState<Interval>('daily');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const enable = async () => {
    const problem = passwordProblem(first, second);
    setError(problem);
    if (problem) return;
    setBusy(true);
    let state: AutoBackup | null = null;
    try {
      state = await enableAutoBackup(repo, interval, first);
    } catch {
      setError(BACKUP_PLACE ? 'Die Sicherung konnte nicht erstellt werden.' : 'In diesen Ordner konnte nicht gesichert werden. Wähle einen anderen.');
    }
    setBusy(false);
    if (!state) return;
    changed();
    closeSheet();
    toast(`Automatische Sicherung eingeschaltet, erste Datei liegt in „${state.folderName}“`);
  };

  return (
    <View style={{ gap: 14 }}>
      <Segments options={INTERVALS} value={interval} onChange={choose} disabled={busy} />
      <Text color={p.soft}>Nur mit diesem Passwort lassen sich die Dateien wieder öffnen. Es kann nicht zurückgesetzt werden, also bewahre es sicher auf.</Text>
      <Field label={`Passwort, mindestens ${MIN_PASSWORD} Zeichen`} value={first} onChangeText={setFirst} editable={!busy} {...password} />
      <Field label="Passwort wiederholen" value={second} onChangeText={setSecond} editable={!busy} {...password} />
      <ErrorText>{error}</ErrorText>
      {busy ? <ActivityIndicator size="large" color={p.A} style={{ minHeight: 52 }} /> : <Button kind="primary" label={BACKUP_PLACE ? 'Einschalten' : 'Ordner wählen'} onPress={() => void enable()} />}
    </View>
  );
}

export function RestorePasswordSheet({ raw, onOpen }: { raw: string; onOpen: (c: BackupContent) => void }) {
  const p = usePalette();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = async () => {
    setError('');
    setBusy(true);
    try {
      onOpen(await openBackup(raw, value, backupCrypto));
    } catch (e) {
      const reason = e instanceof BackupError ? e.reason : 'format';
      setError({
        password: 'Das Passwort stimmt nicht oder die Datei ist beschädigt.',
        version: 'Diese Sicherung stammt aus einer neueren Version der App.',
        format: 'Das ist keine lesbare Sicherung von Fit Entry.',
      }[reason]);
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 14 }}>
      <Text color={p.soft}>Deine Daten ändern sich erst, wenn du im nächsten Schritt bestätigst.</Text>
      <Field label="Passwort" value={value} onChangeText={setValue} editable={!busy} autoFocus {...password} />
      <ErrorText>{error}</ErrorText>
      {busy ? <ActivityIndicator size="large" color={p.A} style={{ minHeight: 52 }} /> : <Button kind="primary" label="Sicherung öffnen" disabled={!value} onPress={() => void open()} />}
    </View>
  );
}

export function RestoreConfirmSheet({ info, createdAt, existing, onConfirm }: {
  info: { workouts: number; sets: number; firstDate: string | null; lastDate: string | null }; createdAt: string; existing: number; onConfirm: () => void;
}) {
  const { closeSheet } = useApp();
  return (
    <View style={{ gap: 14 }}>
      <Text>{`Sicherung vom ${formatLong(createdAt)} mit ${plural(info.workouts, 'Training', 'Trainings')}${range(info.firstDate, info.lastDate)}.`}</Text>
      {existing > 0 && <Text weight="semibold">{`Sie ersetzt alles auf diesem ${DEVICE}, auch ${plural(existing, 'vorhandenes Training', 'vorhandene Trainings')}.`}</Text>}
      <Button kind="primary" label="Wiederherstellen" onPress={onConfirm} />
      <Button label="Abbrechen" onPress={closeSheet} />
    </View>
  );
}

export function ImportSheet({ parsed, overwritten, onConfirm }: { parsed: ParsedImport; overwritten: number; onConfirm: () => void }) {
  const { closeSheet } = useApp();
  const p = usePalette();
  return (
    <View style={{ gap: 14 }}>
      <Text>{`${plural(parsed.workouts, 'Training', 'Trainings')} mit ${plural(parsed.sets, 'Satz', 'Sätzen')}${range(parsed.firstDate, parsed.lastDate)}.`}</Text>
      <Text color={p.soft}>{`Der Plan in der App wird durch den aus der Datei ersetzt. Andere Trainings auf diesem ${DEVICE} bleiben.`}</Text>
      {overwritten > 0 && <Text weight="semibold">{`${plural(overwritten, 'Training gibt', 'Trainings gibt')} es hier schon. Die Fassung aus der Datei ersetzt sie.`}</Text>}
      <Button kind="primary" label="Übernehmen" disabled={!parsed.workouts && !parsed.data.plan_entry.length} onPress={onConfirm} />
      <Button label="Abbrechen" onPress={closeSheet} />
    </View>
  );
}

export function LockDelaySheet({ value, onPick }: { value: number; onPick: (minutes: number) => void }) {
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      {[1, 5, 10, 30].map((m) => (
        <Button key={m} kind={m === value ? 'primary' : 'plain'} label={plural(m, 'Minute', 'Minuten')} onPress={() => onPick(m)} />
      ))}
    </View>
  );
}

export function DeleteAllSheet({ count, onConfirm }: { count: number; onConfirm: () => void }) {
  const { closeSheet } = useApp();
  return (
    <View style={{ gap: 14 }}>
      <Text>{`${plural(count, 'Training', 'Trainings')} und dein geänderter Plan werden von diesem ${DEVICE} gelöscht. Das lässt sich nicht rückgängig machen. Sicherungsdateien bleiben.`}</Text>
      <Button kind="primary" label="Endgültig löschen" onPress={onConfirm} />
      <Button label="Abbrechen" onPress={closeSheet} />
    </View>
  );
}

import { useEffect, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KEEP_FILES } from '../data/autoBackup';
import { BackupError, type BackupContent, describeDump, isBackup } from '../data/backup';
import { ImportError, importWebExport, parseWebExport, type ParsedImport } from '../data/webImport';
import { formatLong, toIsoDate } from '../domain/dates';
import { plural } from '../domain/format';
import { gutter } from '../domain/layout';
import { autoBackup, BACKUP_PLACE, disableAutoBackup, setAutoBackupInterval } from '../native/autoBackup';
import { DEVICE } from '../native/device';
import { authenticate, canLock } from '../native/deviceLock';
import { FileTooLargeError, pickTextFile } from '../native/files';
import { useApp } from '../ui/app';
import { Button, IconButton, Segments } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { useLayout } from '../ui/layout';
import { Text, Title } from '../ui/Text';
import { usePalette } from '../ui/theme';
import { ReminderSettings } from './ReminderSettings';
import { AutoBackupSheet, CreateBackupSheet, DeleteAllSheet, ImportSheet, INTERVALS, LockDelaySheet, RestoreConfirmSheet, RestorePasswordSheet } from './settingsSheets';

export function SettingsScreen({ onBack, lockOn, lockMinutes, onLock }: {
  onBack: () => void; lockOn: boolean; lockMinutes: number; onLock: (on: boolean, minutes: number) => void;
}) {
  const { repo, changed, openSheet, closeSheet, toast } = useApp();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { content, side } = useLayout();
  const [lockable, setLockable] = useState(true);
  useEffect(() => {
    void canLock().then(setLockable);
  }, []);

  const lastBackup = repo.setting('last_backup_at');
  const open = repo.workoutsSince(lastBackup);
  const auto = autoBackup(repo);

  const toggleAuto = async (on: boolean) => {
    if (on) return openSheet('Automatische Sicherung', <AutoBackupSheet />);
    await disableAutoBackup(repo);
    changed();
    toast('Automatische Sicherung ausgeschaltet. Die vorhandenen Dateien bleiben.');
  };

  // Someone holding the unlocked phone must not be able to turn the lock off.
  const toggleLock = async (on: boolean) => {
    if (await authenticate(on ? 'App-Sperre einschalten' : 'App-Sperre ausschalten')) onLock(on, lockMinutes);
  };

  const restore = (content: BackupContent) =>
    openSheet('Sicherung wiederherstellen', (
      <RestoreConfirmSheet
        info={describeDump(content.dump)} createdAt={toIsoDate(new Date(content.createdAt))} existing={repo.history().length}
        onConfirm={() => {
          closeSheet();
          try {
            repo.replaceAll(content.dump);
            repo.setSetting('last_backup_at', new Date().toISOString());
            changed();
            toast('Sicherung wiederhergestellt');
          } catch {
            toast('Die Sicherung ist beschädigt. Es wurde nichts geändert.');
          }
        }}
      />
    ));

  const adopt = (parsed: ParsedImport) =>
    openSheet('Aus der Web-App übernehmen', (
      <ImportSheet
        parsed={parsed} overwritten={repo.history().filter((w) => parsed.data.workout.some((x) => x.id === w.id)).length}
        onConfirm={() => {
          closeSheet();
          try {
            importWebExport(repo, parsed);
            changed();
            toast(`${plural(parsed.workouts, 'Training', 'Trainings')} übernommen. Lösche jetzt die Exportdatei, sie ist nicht verschlüsselt.`);
          } catch (e) {
            toast(e instanceof ImportError ? e.message : 'Der Import ist fehlgeschlagen. Es wurde nichts geändert.');
          }
        }}
      />
    ));

  /** Both kinds of file work from both buttons. */
  const pick = async () => {
    try {
      const raw = await pickTextFile();
      if (raw == null) return;
      if (isBackup(raw)) openSheet('Passwort der Sicherung', <RestorePasswordSheet raw={raw} onOpen={restore} />);
      else adopt(parseWebExport(raw));
    } catch (e) {
      toast(
        e instanceof ImportError ? e.message
          : e instanceof BackupError || e instanceof FileTooLargeError ? 'Das ist keine Sicherung von Fit Entry.'
            : 'Die Datei konnte nicht gelesen werden.',
      );
    }
  };

  const row = { borderTopWidth: 1, borderColor: p.line, paddingVertical: 14 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: side.left + 8, paddingRight: side.right + 20, paddingBottom: 8 }}>
        <IconButton label="Zurück" onPress={onBack}><Icon name="back" color={p.text} /></IconButton>
        <Title size={36} style={{ flex: 1 }}>Einstellungen</Title>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingLeft: side.left + gutter(content), paddingRight: side.right + gutter(content), paddingTop: 4, paddingBottom: insets.bottom + 16 }}>
      <Text size={17} style={{ marginBottom: 18 }}>{`Deine Trainings liegen verschlüsselt auf diesem ${DEVICE} und nirgends sonst. ${DEVICE === 'Handy' ? 'Die App hat keinen Internetzugriff.' : 'Die App schickt nichts ins Internet.'}`}</Text>

      <View style={[row, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <View style={{ flex: 1 }}>
          <Text size={18} weight="semibold">App-Sperre</Text>
          <Text size={15} color={p.soft}>
            {lockable ? (DEVICE === 'Handy' ? 'Fingerabdruck, Gesicht oder Gerätecode' : 'Face ID, Touch ID oder Gerätecode') : `Richte zuerst in den ${DEVICE}-Einstellungen ${DEVICE === 'Handy' ? 'eine Displaysperre' : 'einen Code'} ein.`}
          </Text>
        </View>
        <Switch
          accessibilityLabel="App-Sperre" value={lockOn && lockable} disabled={!lockable} onValueChange={(on) => void toggleLock(on)}
          trackColor={{ true: p.A, false: p.line }} thumbColor="#ffffff"
        />
      </View>
      {lockOn && lockable && (
        <View style={[row, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }]}>
          <Text size={18} weight="semibold">Sperren nach</Text>
          <Button
            label={plural(lockMinutes, 'Minute', 'Minuten')}
            onPress={() => openSheet('Sperren nach', <LockDelaySheet value={lockMinutes} onPick={(m) => { closeSheet(); onLock(true, m); }} />)}
          />
        </View>
      )}

      <View style={row}><ReminderSettings /></View>

      <View style={[row, { gap: 10 }]}>
        <Title size={26}>Sicherung</Title>
        <Text color={p.soft}>
          {lastBackup
            ? `Letzte Sicherung am ${formatLong(toIsoDate(new Date(lastBackup)))}, seitdem ${plural(open, 'Training', 'Trainings')}. `
            : 'Noch keine Sicherung erstellt. '}
          {`Geht das ${DEVICE} verloren, hilft nur diese Datei mit deinem Passwort.`}
        </Text>
        <Button kind="primary" label="Sicherung erstellen" onPress={() => openSheet('Sicherung erstellen', <CreateBackupSheet />)} />
        <Button label="Aus Sicherung wiederherstellen" onPress={() => void pick()} />
      </View>

      <View style={[row, { gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text size={18} weight="semibold">Automatische Sicherung</Text>
            <Text size={15} color={p.soft}>
              {auto
                ? `Zuletzt am ${formatLong(toIsoDate(new Date(auto.at)))} in „${auto.folderName}“. Die neuesten ${KEEP_FILES} Dateien bleiben.`
                : `Täglich oder wöchentlich in ${BACKUP_PLACE ? `„${BACKUP_PLACE}“ in der App „Dateien“` : `einen Ordner auf diesem ${DEVICE}`}`}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Automatische Sicherung" value={!!auto} onValueChange={(on) => void toggleAuto(on)}
            trackColor={{ true: p.A, false: p.line }} thumbColor="#ffffff"
          />
        </View>
        {auto?.failed && (
          <Text weight="semibold" color={p.markA}>
            {`Die letzte Sicherung ist fehlgeschlagen. Schalte sie aus und wieder ein${BACKUP_PLACE ? '' : ', um den Ordner neu zu wählen'}.`}
          </Text>
        )}
        {auto && (
          <>
            <Segments options={INTERVALS} value={auto.interval} onChange={(v) => { setAutoBackupInterval(repo, v); changed(); }} />
            <Text size={15} color={p.soft}>{`Gesichert wird, sobald du die App verlässt und sich etwas geändert hat. Kopiere ab und zu eine Datei an einen anderen Ort, denn mit dem ${DEVICE} geht auch dieser Ordner verloren.${BACKUP_PLACE ? ' Er verschwindet auch, wenn du die App löschst.' : ''}`}</Text>
          </>
        )}
      </View>

      <View style={[row, { gap: 10 }]}>
        <Title size={26}>Web-App</Title>
        <Text color={p.soft}>Übernimm Trainings und Plan aus der Exportdatei der Web-App.</Text>
        <Button label="Exportdatei öffnen" onPress={() => void pick()} />
      </View>

      <View style={[row, { gap: 10 }]}>
        <Title size={26}>Körperbild</Title>
        <Text color={p.soft}>So zeigt der Plan, welche Zonen du trainierst.</Text>
        <Segments
          options={[{ value: 'male', label: 'Mann' }, { value: 'female', label: 'Frau' }]}
          value={repo.setting('body') === 'female' ? 'female' : 'male'} onChange={(v) => { repo.setSetting('body', v); changed(); }}
        />
      </View>

      <View style={{ flexGrow: 1 }} />
      <View style={[row, { paddingBottom: 0 }]}>
        <Button
          kind="text" label="Alle Daten löschen"
          onPress={() => openSheet('Alle Daten löschen?', (
            <DeleteAllSheet count={repo.history().length} onConfirm={() => { closeSheet(); repo.reset(); changed(); toast('Alle Daten gelöscht'); }} />
          ))}
        />
      </View>
      </ScrollView>
    </View>
  );
}

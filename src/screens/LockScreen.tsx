import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bounds, gutter } from '../domain/layout';
import type { OpenFailure } from '../native/database';
import { DEVICE } from '../native/device';
import { Barbell } from '../ui/Barbell';
import { useArrangement } from '../ui/layout';
import { Text, Title } from '../ui/Text';
import { LOCK_BG } from '../ui/theme';

const EMPTY = Array.from({ length: 7 }, () => ({ label: '', done: false }));

const Action = ({ label, onPress, filled }: { label: string; onPress: () => void; filled?: boolean }) => (
  <Pressable
    accessibilityRole="button" onPress={onPress}
    style={{ minHeight: 60, borderRadius: 8, borderWidth: 2, borderColor: '#ffffff', padding: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? '#ffffff' : 'transparent' }}>
    <Text size={19} weight="semibold" color={filled ? '#17181c' : '#ffffff'} style={{ textAlign: 'center' }}>{label}</Text>
  </Pressable>
);

/** Shows no workout data, not even how many exercises there are. */
export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const insets = useSafeAreaInsets();
  const layout = useArrangement(false);
  const { left, right } = bounds(layout);
  const space = gutter(layout.content, 560);
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: LOCK_BG, paddingLeft: left + space, paddingRight: right + space, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ marginLeft: -left - space, marginRight: -right - space, marginBottom: layout.short ? 16 : 40 }}>
          <Barbell plates={EMPTY} height={layout.short ? 70 : 118} />
        </View>
        <Title size={48} color="#ffffff">Fit Entry ist gesperrt</Title>
        <Text size={18} color="#ffffff" style={{ marginTop: 8, maxWidth: 300 }}>Entsperre die App, um dein Training zu sehen.</Text>
      </View>
      <Action filled label="Entsperren" onPress={onUnlock} />
    </View>
  );
}

const REASONS: Record<OpenFailure, string> = {
  'no-encryption': 'Diese Version der App kann nicht verschlüsseln. Deine Daten wurden nicht angerührt. Installiere eine andere Version.',
  'key-missing': `Der Schlüssel zu deinen Trainings fehlt auf diesem ${DEVICE}. Ohne ihn sind sie nicht lesbar.`,
  unreadable: `Deine Trainings konnten nicht geöffnet werden. Starte zuerst das ${DEVICE} neu und versuche es noch einmal.`,
};

/** The database is never deleted without asking. */
export function RecoveryScreen({ reason, onRetry, onReset }: { reason: OpenFailure; onRetry: () => void; onReset: () => void }) {
  const insets = useSafeAreaInsets();
  const layout = useArrangement(false);
  const { left, right } = bounds(layout);
  const space = gutter(layout.content, 560);
  const [confirm, setConfirm] = useState(false);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: LOCK_BG }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingLeft: left + space, paddingRight: right + space, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, gap: 14 }}>
      <Title size={40} color="#ffffff">Daten nicht lesbar</Title>
      <Text size={18} color="#ffffff">{REASONS[reason]}</Text>
      <Action filled label="Noch einmal versuchen" onPress={onRetry} />
      {reason !== 'no-encryption' && !confirm && <Action label="Neu beginnen" onPress={() => setConfirm(true)} />}
      {confirm && (
        <>
          <Text size={18} color="#ffffff">Das löscht die nicht lesbaren Trainings endgültig. Danach kannst du eine Sicherung wiederherstellen.</Text>
          <Action label="Löschen und neu beginnen" onPress={onReset} />
        </>
      )}
    </ScrollView>
  );
}

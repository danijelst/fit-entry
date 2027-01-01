import { View } from 'react-native';
import { parseWeight } from '../domain/training';
import { Field } from './controls';
import { Text } from './Text';
import { usePalette } from './theme';

/** What the text means: a weight, null for none, undefined when it is no weight. */
export const readWeight = (text: string) => parseWeight(text) || (parseWeight(text) === undefined ? undefined : null);

export function WeightField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const p = usePalette();
  const wrong = readWeight(value) === undefined;
  return (
    <View style={{ gap: 4 }}>
      <Field label="Standardgewicht in kg" placeholder="Kein Standardgewicht" value={value} onChangeText={onChange} error={wrong} keyboardType="decimal-pad" maxLength={6} selectTextOnFocus />
      <Text size={14} color={wrong ? p.markA : p.soft}>
        {wrong ? 'Bitte ein Gewicht bis 999,99 kg eingeben.' : 'Damit startet das nächste Training. Danach schlägt die App Steigerungen vor.'}
      </Text>
    </View>
  );
}

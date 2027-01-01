import { Text as RNText, type TextProps } from 'react-native';
import { font, usePalette } from './theme';

interface Props extends TextProps {
  size?: number;
  weight?: keyof typeof font;
  color?: string;
}

/** Follows the system font size up to 200 %. */
export function Text({ size = 16, weight = 'regular', color, style, ...rest }: Props) {
  const p = usePalette();
  // The display font needs 1.2 or Android cuts off the bottom of letters such as g.
  const lineHeight = Math.round(size * (weight === 'display' ? 1.2 : 1.4));
  return (
    <RNText
      maxFontSizeMultiplier={2}
      style={[{ fontFamily: font[weight], fontSize: size, lineHeight, color: color ?? p.text }, style]}
      {...rest}
    />
  );
}

export const Title = ({ size = 42, ...rest }: Props) => (
  <Text size={size} weight="display" accessibilityRole="header" {...rest} />
);

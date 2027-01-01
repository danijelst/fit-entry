import { createContext, useContext } from 'react';
import type { Day } from '../domain/types';

const light = {
  bg: '#ffffff', text: '#17181c', soft: '#5c5f68', line: '#d9dade', field: '#f3f3f4',
  A: '#c4122f', markA: '#b30f2a', markB: '#0b4aa8',
  days: ['#c4122f', '#0b4aa8', '#1d7a2e', '#7a35b0', '#a84a00', '#0077a3', '#a3186c'],
  marks: ['#b30f2a', '#0b4aa8', '#1a6b29', '#7a35b0', '#984300', '#006b93', '#a3186c'],
  band: '#dbe7fb', bar: '#8a8e98',
};
const dark: typeof light = {
  bg: '#141416', text: '#f2f2f0', soft: '#a9abb3', line: '#36373d', field: '#222327',
  A: '#a30f27', markA: '#ff7d8d', markB: '#86b4ff',
  days: ['#a30f27', '#0a3f90', '#1a6b29', '#632a91', '#8c3e00', '#00658a', '#8a145b'],
  marks: ['#ff7d8d', '#86b4ff', '#7fd08d', '#c9a0f0', '#f2a56b', '#6cc6e8', '#f08cc0'],
  band: '#1c2f4f', bar: '#777a84',
};

export type Palette = typeof light;
export const palettes = { light, dark };
export const STEEL = '#d5d8dd';
export const LOCK_BG = '#17181c';

export const PaletteContext = createContext<Palette>(light);
export const usePalette = () => useContext(PaletteContext);
/** The name always stands next to the colour, which repeats after seven units. */
const place = (day: Day) => (day.charCodeAt(0) - 65) % 7;
/** Background for white text */
export const dayColor = (p: Palette, day: Day) => p.days[place(day)];
/** Text and marks on the background of the app */
export const markColor = (p: Palette, day: Day) => p.marks[place(day)];

export const font = {
  regular: 'Barlow', medium: 'Barlow-Medium', semibold: 'Barlow-SemiBold', display: 'BarlowCondensed-Bold',
} as const;

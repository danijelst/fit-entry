import { useVerticalBarEdgeIOS } from 'expo-status-bar';
import { createContext, useContext } from 'react';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { arrange, type Layout } from '../domain/layout';

/** How the screens use the window right now. It changes while the app runs: rotation, windows on an iPad, opening an iPhone Duo. */
export function useArrangement(tabs: boolean): Layout {
  // The frame follows the window. The dimensions of React Native can lag behind when a window is resized.
  const { width, height } = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const edge = useVerticalBarEdgeIOS();
  return arrange({ width, height, insets, bar: edge && (edge === 'leading' ? 'left' : 'right'), tabs });
}

/** For screens next to the tabs. Everything that covers the whole window calls useArrangement(false). */
export const LayoutContext = createContext<Layout | null>(null);
export function useLayout(): Layout {
  const layout = useContext(LayoutContext);
  if (!layout) throw new Error('outside LayoutContext');
  return layout;
}

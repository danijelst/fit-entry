import { createContext, type ReactNode, useContext } from 'react';
import type { Repository } from '../data/repository';
import type { Day } from '../domain/types';

export interface AppState {
  repo: Repository;
  today: string;
  /** Call after every write. All screens read from the database when they render. */
  changed: () => void;
  /** Accent of the workout being viewed. */
  day: Day;
  openWorkout: (date: string, day: Day) => void;
  openSheet: (title: string, content: ReactNode) => void;
  closeSheet: () => void;
  /** Short message, with undo for eight seconds if given. */
  toast: (text: string, undo?: () => void) => void;
}

export const AppContext = createContext<AppState | null>(null);
export function useApp(): AppState {
  const app = useContext(AppContext);
  if (!app) throw new Error('outside AppContext');
  return app;
}

import { createContext, useContext } from 'react';
import { Store } from './store/types';
import { Change, Data } from './types';
import { Theme } from './theme';

export interface SyncInfo { connected: boolean; busy: boolean; ok: boolean; msg: string }
export interface SyncApi { info: SyncInfo; run: () => void; connect: (token: string) => void; disconnect: () => void }

export interface AppCtx {
  data: Data;
  store: Store;
  theme: Theme;
  save: (changes: Change[]) => void;
  /** Data including edits not yet re-rendered (a text box commits just before the next tap). */
  latest: () => Data;
  sync: SyncApi;
}
export const Ctx = createContext<AppCtx>(null as any);
export const useApp = () => useContext(Ctx);

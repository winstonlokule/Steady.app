import { Change, Data } from '../types';
export interface Store {
  label: string;
  load(): Promise<Data>;
  apply(changes: Change[]): Promise<void>;
  getMeta(key: string): Promise<string>;
  setMeta(key: string, value: string): Promise<void>;
}

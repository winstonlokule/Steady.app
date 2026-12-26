import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Platform, Pressable, ScrollView, StatusBar, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ctx, SyncInfo } from './src/ctx';
import { syncGist } from './src/sync';
import { today } from './src/dates';
import { ProgressScreen } from './src/screens/Progress';
import { PlansScreen } from './src/screens/Plans';
import { SettingsScreen } from './src/screens/Settings';
import { TodayScreen } from './src/screens/Today';
import { migrateSeed, SEED_VERSION, seedData } from './src/seed';
import { openStore } from './src/store/sqlite';
import { Store } from './src/store/types';
import { dark, light } from './src/theme';
import { Change, Data, Table } from './src/types';
import { newer } from './src/backup';
import { T } from './src/ui';

const PREVIEW = process.env.STEADY_PREVIEW === '1';
const TABS = ['Today', 'Plans', 'Progress', 'Settings'] as const;

const merge = (data: Data, changes: Change[]): Data => {
  const next = { ...data };
  for (const t of new Set<Table>(changes.map((c) => c.table))) {
    const rows = new Map((next[t] as { id: string }[]).map((r) => [r.id, r]));
    for (const c of changes) if (c.table === t) rows.set(c.row.id, c.row);
    next[t] = [...rows.values()] as any;
  }
  return next;
};

export default function App() {
  const theme = useColorScheme() === 'dark' ? dark : light;
  const [data, setData] = useState<Data | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Today');
  const [date, setDate] = useState(today());
  const lastDay = useRef(today());
  const dataRef = useRef<Data | null>(null);
  const latest = useCallback(() => dataRef.current!, []);

  useEffect(() => {
    (async () => {
      const s = await openStore();
      let d = await s.load();
      if (!d.plans.length) {
        await s.apply(newer(d, seedData()));
        await s.setMeta('seedVersion', String(SEED_VERSION));
        d = await s.load();
      } else if (Number((await s.getMeta('seedVersion')) || 0) < SEED_VERSION) {
        await s.apply(migrateSeed(d));
        await s.setMeta('seedVersion', String(SEED_VERSION));
        d = await s.load();
      }
      dataRef.current = d; setStore(s); setData(d);
    })().catch((e) => setError(`Could not open your data: ${e.message ?? e}`));
    // Move to the new day if the app was left open overnight.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && lastDay.current !== today()) { lastDay.current = today(); setDate(today()); }
    });
    return () => sub.remove();
  }, []);

  const [info, setInfo] = useState<SyncInfo>({ connected: false, busy: false, ok: true, msg: '' });
  const syncing = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastRun = useRef(0);
  const runRef = useRef<() => Promise<void>>(async () => {});

  const commit = useCallback((changes: Change[]) => {
    if (!store || !changes.length) return;
    dataRef.current = merge(dataRef.current!, changes);
    setData(dataRef.current);
    store.apply(changes).catch((e) => setError(`Could not save: ${e.message ?? e}`));
  }, [store]);

  // Every edit made here is followed, a moment later, by a sync (when connected).
  const save = useCallback((changes: Change[]) => {
    commit(changes);
    if (info.connected) { again.current = true; clearTimeout(timer.current); timer.current = setTimeout(() => runRef.current(), 2500); }
  }, [commit, info.connected]);

  runRef.current = async () => {
    if (!store || PREVIEW) return;
    if (syncing.current) { again.current = true; return; }
    const token = await store.getMeta('gistToken');
    if (!token) return setInfo((i) => ({ ...i, connected: false }));
    syncing.current = true; again.current = false; lastRun.current = Date.now();
    setInfo((i) => ({ ...i, connected: true, busy: true }));
    try {
      const r = await syncGist(token, dataRef.current!, await store.getMeta('gistId'));
      await store.setMeta('gistId', r.gistId);
      // An edit made while syncing is newer than what came back, so it wins.
      const cur = dataRef.current!;
      commit(r.changes.filter((c) => !(cur[c.table] as { id: string; updatedAt: number }[]).some((x) => x.id === c.row.id && x.updatedAt >= c.row.updatedAt)));
      const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setInfo({ connected: true, busy: false, ok: true, msg: `Synced at ${at}. Received ${r.changes.length}, sent ${r.pushed}.` });
    } catch (e: any) {
      setInfo({ connected: true, busy: false, ok: false, msg: e.message ?? 'Sync failed.' });
    }
    syncing.current = false;
    if (again.current) { again.current = false; setTimeout(() => runRef.current(), 500); }
  };

  const sync = {
    info,
    run: () => { runRef.current(); },
    connect: (token: string) => { store?.setMeta('gistToken', token).then(() => { store.setMeta('gistId', ''); runRef.current(); }); },
    disconnect: () => { store?.setMeta('gistToken', ''); setInfo({ connected: false, busy: false, ok: true, msg: 'Disconnected. Your data stays on this device.' }); },
  };

  // Sync on start, when you come back to the app, and once a minute while it is open.
  useEffect(() => {
    if (!store || PREVIEW) return;
    runRef.current();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && Date.now() - lastRun.current > 10_000) runRef.current(); });
    const iv = setInterval(() => { if (AppState.currentState === 'active') runRef.current(); }, 60_000);
    return () => { sub.remove(); clearInterval(iv); };
  }, [store]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
        <StatusBar barStyle={theme === dark ? 'light-content' : 'dark-content'} />
        {data && store ? (
          <Ctx.Provider value={{ data, store, theme, save, latest, sync }}>
            <View style={{ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
              <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
                <T bold size={24}>STEADY</T>
                {!!error && <T color={theme.warn} size={13}>{error}</T>}
              </View>
              <ScrollView key={tab} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                <Pressable accessible={false} onPress={Platform.OS === 'web' ? undefined : Keyboard.dismiss} style={{ gap: 14 }}>
                {tab === 'Today' && <TodayScreen date={date} setDate={setDate} />}
                {tab === 'Plans' && <PlansScreen />}
                {tab === 'Progress' && <ProgressScreen />}
                {tab === 'Settings' && <SettingsScreen />}
                </Pressable>
              </ScrollView>
              <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: theme.line, padding: 6, gap: 6 }}>
                {TABS.map((name) => (
                  <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} aria-selected={tab === name} onPress={() => setTab(name)}
                    style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 8, backgroundColor: tab === name ? theme.accent : 'transparent' }}>
                    <T bold size={14} color={tab === name ? theme.onAccent : theme.muted}>{name}</T>
                  </Pressable>
                ))}
              </View>
            </View>
          </Ctx.Provider>
        ) : (
          <View style={{ padding: 24 }}><Text style={{ color: error ? theme.warn : theme.muted }}>{error || 'Opening…'}</Text></View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

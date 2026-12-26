import React, { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { exportJson, importJson } from '../backup';
import { useApp } from '../ctx';
import { today } from '../dates';
import { pickTextFile } from '../pickFile';
import { Button, Card, DangerButton, Input, Row, T } from '../ui';

const PREVIEW = process.env.STEADY_PREVIEW === '1';
const TOKEN_URL = 'https://github.com/settings/tokens/new?description=STEADY%20sync&scopes=gist';

export function SettingsScreen() {
  const { data, save, store, latest, sync, theme } = useApp();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [token, setToken] = useState('');

  const restoreText = (raw: string) => {
    try {
      const changes = importJson(raw.trim(), latest());
      save(changes); setText(''); setMsg(`Restored ${changes.length} records. Newer entries on this device were kept.`);
    } catch (e: any) { setMsg(e.message); }
  };
  const chooseFile = async () => {
    try {
      const f = await pickTextFile();
      if (f) restoreText(f.text);
    } catch (e: any) { setMsg(e.message ?? 'Could not read that file.'); }
  };
  const exportNow = async () => {
    const json = exportJson(data);
    setText(json);
    if (Platform.OS !== 'web') { await Share.share({ message: json }); return; }
    try { await navigator.clipboard.writeText(json); setMsg('Backup copied. Paste it somewhere safe.'); }
    catch { setMsg('Select the text in the box and copy it.'); }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportJson(data)], { type: 'application/json' }));
    a.download = `steady-backup-${today()}.json`;
    a.click();
  };

  return (
    <>
      <Card>
        <T bold size={17}>Sync between devices</T>
        {PREVIEW ? <T muted size={13}>Sync is switched off in this browser preview. It is included in the app project.</T> : sync.info.connected ? (
          <>
            <T muted size={13}>Connected. Changes sync by themselves a few seconds after you make them, when the app opens, and every minute. Use the same token on every device.</T>
            <Row>
              <Button title={sync.info.busy ? 'Syncing…' : 'Sync now'} onPress={sync.run} />
              <DangerButton title="Disconnect" confirm="Tap again to disconnect" onPress={sync.disconnect} />
            </Row>
          </>
        ) : (
          <>
            <T muted size={13}>Keeps your phone and laptop the same through a private GitHub Gist. Create a token that has only the “gist” permission, then paste it here on each device.</T>
            <Row><Button small kind="ghost" title="Open GitHub token page" onPress={() => Linking.openURL(TOKEN_URL)} /></Row>
            <Input placeholder="GitHub token" secureTextEntry autoCapitalize="none" value={token} onChangeText={setToken} />
            <Row><Button title="Connect and sync" onPress={() => { const tk = token.trim(); if (tk) { sync.connect(tk); setToken(''); } }} /></Row>
          </>
        )}
        {!!sync.info.msg && <T size={13} color={sync.info.ok ? theme.muted : theme.warn} accessibilityLiveRegion="polite">{sync.info.msg}</T>}
      </Card>
      <Card>
        <T bold size={17}>Backup and restore</T>
        <T muted size={13}>Data is saved in {store.label}. Backups from the old STEADY web page can be restored here too.</T>
        <Row>
          <Button title="Copy backup" onPress={exportNow} />
          {Platform.OS === 'web' && !PREVIEW && <Button kind="ghost" title="Download file" onPress={download} />}
        </Row>
        <Row>
          <Button title="Choose backup file…" onPress={chooseFile} />
        </Row>
        <Input placeholder="Or paste a backup here, then tap Restore pasted text" multiline value={text} onChangeText={setText} style={{ height: 110, textAlignVertical: 'top' }} />
        <Row><Button kind="ghost" title="Restore pasted text" onPress={() => restoreText(text)} /></Row>
        {!!msg && <T size={13} muted accessibilityLiveRegion="polite">{msg}</T>}
      </Card>
    </>
  );
}

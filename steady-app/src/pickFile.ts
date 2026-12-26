// Phone and tablet: the system file picker. Returns null if the user cancels.
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  return { name: a.name, text: await new File(a.uri).text() };
}

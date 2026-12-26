// Browser: a plain file input, so it needs no extra libraries.
export function pickTextFile(): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, text: String(r.result) });
      r.onerror = () => reject(new Error('Could not read that file.'));
      r.readAsText(f);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

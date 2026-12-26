// Same purple identity as the original STEADY. Chart colors validated for both surfaces.
export const light = {
  bg: '#f3f3f0', surface: '#ffffff', ink: '#17181c', muted: '#5d6068', line: '#dcdcd6',
  accent: '#5b34c7', onAccent: '#ffffff', soft: '#ebe4fb', good: '#1f7a4d', warn: '#9a5600',
};
export const dark: typeof light = {
  bg: '#0f1013', surface: '#18191e', ink: '#ecedf0', muted: '#9a9ca6', line: '#2a2c33',
  accent: '#9478f0', onAccent: '#100b24', soft: '#2a2342', good: '#52c28a', warn: '#e0a24a',
};
export type Theme = typeof light;

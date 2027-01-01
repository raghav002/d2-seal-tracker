// Build-time configuration, supplied via Vite env vars (see .env.example).
export interface Config {
  apiKey: string;
  bungieName: string;
}

export function readConfig(): Config | { missing: string[] } {
  const apiKey = import.meta.env.VITE_BUNGIE_API_KEY?.trim() ?? '';
  const bungieName = import.meta.env.VITE_BUNGIE_NAME?.trim() ?? '';
  const missing = [
    ...(apiKey ? [] : ['VITE_BUNGIE_API_KEY']),
    ...(bungieName ? [] : ['VITE_BUNGIE_NAME']),
  ];
  return missing.length ? { missing } : { apiKey, bungieName };
}

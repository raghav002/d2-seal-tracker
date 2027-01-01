// Build-time configuration, supplied via Vite env vars (see .env.example).
export interface Config {
  apiKey: string;
  bungieName: string;
}

export function readConfig(): Config | { problems: string[] } {
  const apiKey = import.meta.env.VITE_BUNGIE_API_KEY?.trim() ?? '';
  const bungieName = import.meta.env.VITE_BUNGIE_NAME?.trim() ?? '';
  const problems: string[] = [];

  if (!apiKey) problems.push('VITE_BUNGIE_API_KEY is not set.');
  if (!bungieName) {
    problems.push('VITE_BUNGIE_NAME is not set.');
  } else if (!/#\d+$/.test(bungieName)) {
    // In .env files an unquoted # starts a comment, silently dropping the code.
    problems.push(
      `VITE_BUNGIE_NAME is "${bungieName}", which is missing its #code. ` +
        'Use the full Bungie name in quotes, e.g. VITE_BUNGIE_NAME="Guardian#1234".',
    );
  }

  return problems.length ? { problems } : { apiKey, bungieName };
}

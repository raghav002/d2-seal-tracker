/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BUNGIE_API_KEY?: string;
  readonly VITE_BUNGIE_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

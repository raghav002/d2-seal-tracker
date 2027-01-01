/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from /<repo>/; the dev server stays at the root.
  base: command === 'build' ? '/d2-seal-tracker/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
}));

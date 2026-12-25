import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'tests/**/*.{test,spec}.{ts,tsx}'],
    pool: 'threads',
    testTimeout: 10000,
    teardownTimeout: 1000,
    env: {
      VITE_SUPABASE_URL: 'https://placeholder-test-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'placeholder-test-anon-key',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});

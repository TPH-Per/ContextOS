import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import path from 'path';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    alias: {
      'memory': path.resolve(__dirname, './packages/memory/src'),
      '@contextOS/shared': path.resolve(__dirname, './packages/shared/src'),
    }
  }
});

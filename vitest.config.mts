import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Resolve the `src/*` and `app/*` import shortcuts from tsconfig.json.
    tsconfigPaths: true
  },
  test: {
    environment: 'node',
    // Turn the cache off so reruns always test current code.
    fsModuleCache: false,
    globals: true,
    include: ['src/**/*.spec.ts']
  }
});

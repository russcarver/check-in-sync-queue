import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Turn the cache off so reruns always test current code.
    fsModuleCache: false
  }
});

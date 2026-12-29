import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    coverage: {
      include: ['pineapple/js/pineapple.js'],
      reporter: ['text', 'lcov'],
    },
  },
});

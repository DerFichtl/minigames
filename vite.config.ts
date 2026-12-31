import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 5181, strictPort: true },
  preview: { port: 5182, strictPort: true },
  test: {
    include: ['src/**/*.test.ts', 'pruefung/**/*.test.ts'],
    environment: 'node',
  },
});

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Relative asset paths so the same build works on GitHub Pages
// (https://skyhart1377.github.io/GVC_Kitchen_System/) and on a local preview.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

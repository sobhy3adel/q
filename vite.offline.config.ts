import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const isTrialBuild = process.env.PPT_TRIAL_BUILD === '1';

export default defineConfig({
  define: {
    __PPT_BUILD_TRIAL__: JSON.stringify(isTrialBuild),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: isTrialBuild ? 'dist-offline-trial' : 'dist-offline',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 1000000,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/offline/offlineEntry.tsx'),
      output: {
        format: 'iife',
        name: 'ClassArenaOffline',
        inlineDynamicImports: true,
        entryFileNames: 'assets/offline.js',
        assetFileNames: 'assets/offline.[ext]',
      },
    },
  },
});

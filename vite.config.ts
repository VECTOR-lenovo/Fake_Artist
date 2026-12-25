import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { devMultiplayerPlugin } from './server/devMultiplayerPlugin';

export default defineConfig({
  plugins: [react(), devMultiplayerPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['framer-motion', 'lucide-react'],
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
  },
});

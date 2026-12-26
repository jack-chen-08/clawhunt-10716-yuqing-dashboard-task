import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// publicDir 指向 02_input/data：五份 CSV 随构建原样拷到站点根（/orders.csv 等）
export default defineConfig({
  plugins: [react()],
  publicDir: '../02_input/data',
  server: { port: 4381, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
});

import { defineConfig } from 'vite';

/**
 * 截图覆盖层独立构建：只产出 `ui/shot.js` 与 `ui/shot.css`。
 * 覆盖层必须比 3.7MB 的主工作台包更轻、更快，因此不进入 App 的 React 入口。
 */
export default defineConfig({
  base: './',
  build: {
    outDir: '../ui',
    emptyOutDir: false,
    cssCodeSplit: false,
    lib: {
      entry: 'src/shot/main.ts',
      formats: ['iife'],
      name: 'A8Shot',
      fileName: () => 'shot.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: 'shot.[ext]',
      },
    },
  },
});

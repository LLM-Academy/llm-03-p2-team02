import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 앱 화면. 웹 최종본과 기록이 섞이지 않게 저장 이름을 따로 쓴다
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  // 휴대폰에서 빨리 켜지게 첫 화면 그림은 줄인 것을 쓴다(art-tools/app_strips.py)
  resolve: { alias: [{ find: /^\.\/art\/(speaker|mic|bridge)\.webp$/, replacement: fileURLToPath(new URL('./src/app/art/', import.meta.url)) + '$1.webp' }] },
  define: { 'import.meta.env.VITE_PRE': JSON.stringify('encore.app.') },
  build: { outDir: 'dist-app', rollupOptions: { input: 'app.html' } },
})

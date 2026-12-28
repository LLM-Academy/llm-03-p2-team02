import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 휴대폰 앱 화면. 웹 v3(dist)와 섞이지 않게 dist-app에 따로 묶는다
export default defineConfig({ plugins: [react(), viteSingleFile()], build: { outDir: 'dist-app', rollupOptions: { input: 'app.html' } } })

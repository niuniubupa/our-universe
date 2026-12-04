import {pwaPlugin} from './build/pwa-plugin.mjs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ plugins: [react(),pwaPlugin()], base: '/our-universe/' })

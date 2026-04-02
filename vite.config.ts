import fs from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// 默认 127.0.0.1：与 localhost 的 IPv6(::1) 解析分离，避免多项目同端口时浏览器打开错应用。
// 需要局域网访问时：VITE_HOST=0.0.0.0 npm run dev
const devHost = process.env.VITE_HOST || '127.0.0.1'
const devPort = Number.parseInt(process.env.VITE_PORT || '5173', 10)

function getBackendProxyPort(): number {
  const fromEnv = process.env.VITE_API_PORT?.trim()
  if (fromEnv && /^\d+$/.test(fromEnv)) {
    return Number.parseInt(fromEnv, 10)
  }
  const portFile = path.resolve(__dirname, 'server/.dev-backend-port')
  try {
    const raw = fs.readFileSync(portFile, 'utf8').trim()
    const n = Number.parseInt(raw, 10)
    if (!Number.isNaN(n) && n > 0 && n < 65536) {
      return n
    }
  } catch {
    // 无文件或读失败
  }
  return 3001
}

const backendOrigin = `http://127.0.0.1:${getBackendProxyPort()}`

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: devHost,
    port: devPort,
    strictPort: false,
    allowedHosts: ['.ngrok-free.app', '.ngrok.io', '.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: backendOrigin,
        changeOrigin: true,
      },
      '/socket.io': {
        target: backendOrigin,
        changeOrigin: true,
        ws: true,
      },
    },
  },
})

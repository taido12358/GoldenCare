import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `vite --mode admin` / `vite build --mode admin` = web QUẢN TRỊ (entry admin.html, cổng 5176, xuất ra
// dist-admin/). Mặc định = web người dùng (index.html → dist/). Hai bản build hoàn toàn tách nhau.
export default defineConfig(({ mode }) => {
  const admin = mode === 'admin'
  // `vite --mode card` (chỉ dev) = trang THIỆP (card.html, cổng 5177). Bản build mặc định đã gồm cả card.html.
  const card = mode === 'card'
  return {
  plugins: [
    react(),
    // Dev, chế độ admin: mọi đường dẫn trang (không phải file/asset/module Vite) trả về admin.html để
    // router phía client xử lý — mặc định Vite trả index.html (web người dùng). Không ảnh hưởng build.
    ...(admin || card ? [{
      name: 'admin-spa-fallback',
      configureServer(server: { middlewares: { use: (fn: (req: { url?: string; method?: string }, res: unknown, next: () => void) => void) => void } }) {
        server.middlewares.use((req, _res, next) => {
          const u = req.url ?? ''
          if (req.method === 'GET' && !u.includes('.') && !u.startsWith('/@') && !u.startsWith('/node_modules') && !u.startsWith('/src')) req.url = admin ? '/admin.html' : '/card.html'
          next()
        })
      },
    }] : []),
  ],
  server: {
    port: admin ? 5176 : card ? 5177 : 5175,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/v1'),
      },
    },
  },
  build: {
    outDir: admin ? 'dist-admin' : 'dist',
    rollupOptions: {
      input: admin ? 'admin.html' : { main: 'index.html', card: 'card.html' },
      output: {
        // Tách các thư viện lớn ít đổi (react/router/framer-motion) ra khỏi bundle
        // chính — trước đây không có manualChunks nên mọi thứ gộp vào 1 file JS lớn,
        // trình duyệt phải tải lại toàn bộ mỗi khi code của app đổi dù các thư viện
        // này không hề thay đổi.
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
        },
      },
    },
  },
  }
})

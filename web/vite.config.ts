import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/v1'),
      },
    },
  },
  build: {
    rollupOptions: {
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
})

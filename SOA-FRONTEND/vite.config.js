import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_API_BASE_URL || 'http://localhost:8080';

  const proxyConfig = {
    target: apiTarget,
    changeOrigin: true,
    secure: false,
    bypass(req) {
      if (req.method === 'GET' && req.headers.accept && req.headers.accept.includes('text/html')) {
        return '/index.html';
      }
      return undefined;
    },
  };

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/users': proxyConfig,
        '/vendors': proxyConfig,
        '/products': proxyConfig,
        '/orders': proxyConfig,
        '/admin': proxyConfig,
      },
    },
  };
});

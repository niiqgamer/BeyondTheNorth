import react from '@vitejs/plugin-react'
export default {
  plugins: [react()],
  optimizeDeps: { include: ['pixi.js'] },
  build: { chunkSizeWarningLimit: 850 },
}

import react from '@vitejs/plugin-react'

// The repository root doubles as a static site. Vite always uses live sources.
export default {
  base: './',
  plugins: [
    react(),
    {
      name: 'use-source-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace(
            /<!-- game-entry -->[\s\S]*?<!-- \/game-entry -->/,
            '<link rel="icon" href="/art/i3.webp"><script type="module" src="/src/main.tsx"></script>',
          )
        },
      },
    },
  ],
  optimizeDeps: { include: ['pixi.js'] },
  build: { chunkSizeWarningLimit: 850 },
}

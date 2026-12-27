import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'

// A classic script works from file URLs without a module loader or fetch.
// Library mode keeps the fonts in CSS and includes Pixi and combat in the same JS.
const [{ output }] = await build({
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    target: 'es2020',
    lib: { entry: 'src/main.tsx', name: 'BeyondTheNorth', formats: ['iife'] },
    modulePreload: false,
  },
  logLevel: 'warn',
})
const script = output.find((x) => x.type === 'chunk').code
const style = output.find((x) => x.fileName.endsWith('css')).source
if (output.length !== 2 || script.includes('import.meta') || script.includes('import(')) {
  throw new Error('The offline release must have one classic script and one stylesheet')
}

if (process.argv.includes('--pages')) {
  mkdirSync('play', { recursive: true })
  writeFileSync('play/game.js', script)
  writeFileSync('play/game.css', style)
} else {
  const files = {}
  for (const dir of ['art', 'audio']) {
    const mime = dir === 'art' ? 'image/webp' : 'audio/mpeg'
    for (const name of readdirSync('public/' + dir)) {
      if (dir === 'art' && !name.endsWith('.webp')) continue
      const file = '/' + dir + '/' + name
      files[file] = 'data:' + mime + ';base64,' + readFileSync('public' + file).toString('base64')
    }
  }
  const notices = readFileSync('public/THIRD_PARTY_NOTICES.txt', 'utf8')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
  const code = ('window.BTN_FILES=' + JSON.stringify(files) + ';\n' + script).replace(
    /<\/script/gi,
    '<\\/script',
  )
  const doc = readFileSync('index.html', 'utf8')
    .replace(
      /<!-- game-entry -->[\s\S]*?<!-- \/game-entry -->/,
      () => '<link rel="icon" href="' + files['/art/i3.webp'] + '"><style>' + style + '</style>',
    )
    .replace('<!-- embedded-game -->', () => '<script>' + code + '</script>')
    .replace('</body>', () => '<pre hidden id="third-party-notices">' + notices + '</pre></body>')
  if (doc.includes('game-entry') || !doc.includes('window.BTN_FILES=')) throw Error('Missing HTML entry')
  mkdirSync('dist', { recursive: true })
  writeFileSync('dist/Beyond-the-North.html', doc)
}

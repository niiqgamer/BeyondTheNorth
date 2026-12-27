import { build } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'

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
  throw new Error('The Pages bundle must have one classic script and one stylesheet')
}

mkdirSync('play', { recursive: true })
writeFileSync('play/game.js', script)
writeFileSync('play/game.css', style)

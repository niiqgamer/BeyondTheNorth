import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
const { output } = await build({
  build: {
    write: false,
    assetsInlineLimit: 1000000,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
    modulePreload: false,
  },
  logLevel: 'warn',
})
const script = output.find((x) => x.type === 'chunk').code
const style = output.find((x) => x.fileName.endsWith('css')).source
const files = {}
for (const dir of ['art', 'audio']) {
  const mime = dir === 'art' ? 'image/webp' : 'audio/mpeg'
  for (const name of readdirSync('public/' + dir)) {
    const file = '/' + dir + '/' + name
    files[file] = [mime, readFileSync('public' + file).toString('base64')]
  }
}
const notices = readFileSync('public/THIRD_PARTY_NOTICES.txt', 'utf8')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
const doc = readFileSync('index.html', 'utf8')
  .replace(/<link[^>]+>/g, '')
  .replace('</head>', '<style>' + style + '</style></head>')
  .replace('</body>', () => '<pre hidden id="third-party-notices">' + notices + '</pre></body>')
const code = script
  .replace(
    /(["'`])\/(art|audio)\/([\w.]+)\1/g,
    (_, q, dir, name) => 'window.BTN_FILES["/' + dir + '/' + name + '"]',
  )
  .replace(/<\/script/gi, '<\\/script')
const css = doc.replace(
  /url\((["']?)\/art\/(\w+\.webp)\1\)/g,
  (_, q, n) => 'url(data:image/webp;base64,' + files['/art/' + n][1] + ')',
)
const result = css.replace(
  /<script type="module".*?<\/script>/,
  () =>
    `<script>window.BTN_FILES={};for(const [k,[type,data]] of Object.entries(${JSON.stringify(files)}))window.BTN_FILES[k]=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],{type}));</script><script type="module">${code}</script>`,
)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/Beyond-the-North.html', result)

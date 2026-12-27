import manifest from './manifest.json'

// Source and dist use ./art. Pages and an extracted repository use ./public/art.
// The offline HTML supplies data URLs without contacting a server.
const base = document.getElementById('game')?.dataset.assets ?? '.'
const embedded = (window as Window & { BTN_FILES?: Record<string, string> }).BTN_FILES
export function assetUrl(path: string) {
  return embedded?.[path] ?? base + path
}

export const art: typeof manifest = JSON.parse(JSON.stringify(manifest), (_, value) =>
  typeof value === 'string' && value.startsWith('/art/') ? assetUrl(value) : value,
)

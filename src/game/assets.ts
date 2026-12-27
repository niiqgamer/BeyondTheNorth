import manifest from './manifest.json'

// Source and dist use ./art. Pages and an extracted repository use ./public/art.
const base = document.getElementById('game')?.dataset.assets ?? '.'
export function assetUrl(path: string) {
  return base + path
}

export const art: typeof manifest = JSON.parse(JSON.stringify(manifest), (_, value) =>
  typeof value === 'string' && value.startsWith('/art/') ? assetUrl(value) : value,
)

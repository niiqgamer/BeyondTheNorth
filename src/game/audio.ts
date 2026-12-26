import type { Save } from './account'
function url(name: string) {
  const file = '/audio/' + name + '.mp3'
  return (window as Window & { BTN_FILES?: Record<string, string> }).BTN_FILES?.[file] ?? file
}
let music: HTMLAudioElement | undefined,
  last = '',
  unlocked = false,
  level = 0
let volume = 0
const taps: Record<string, HTMLAudioElement> = {}
function play() {
  if (!unlocked || !music) return
  music.volume = volume
  if (!volume || document.hidden) music.pause()
  else music.play().catch(() => {})
}
export function configure(s: Save['settings'], fighting: boolean) {
  const name = fighting ? 'battle' : 'haven'
  if (last !== name) {
    last = name
    music?.pause()
    music = new Audio(url(name))
    music.loop = true
  }
  volume = s.music / 180
  level = s.sfx / 100
  play()
}
let lastHit = 0
export function sound(cue: 'tap' | 'victory' | 'reward' | 'loss' | 'impact' | 'spell') {
  if (!unlocked || !level || document.hidden) return
  const hit = cue === 'impact' || cue === 'spell'
  if (hit && performance.now() - lastHit < 180) return
  if (hit) lastHit = performance.now()
  const name = hit || cue === 'loss' ? cue : 'cues'
  const a = (taps[cue] ??= new Audio(url(name)))
  a.currentTime = cue === 'victory' ? 5.86 : 0
  a.volume = level * (cue === 'tap' ? 0.28 : hit ? 0.45 : 0.85)
  a.playbackRate = cue === 'tap' ? 1.6 : 1
  a.play().catch(() => {})
  if (cue === 'tap' || cue === 'reward') window.setTimeout(() => a.pause(), cue === 'tap' ? 135 : 2950)
}
document.addEventListener('pointerdown', (e) => {
  if (!unlocked) {
    unlocked = true
    play()
  }
  if ((e.target as Element).closest('button')) sound('tap')
})
document.addEventListener('visibilitychange', play)

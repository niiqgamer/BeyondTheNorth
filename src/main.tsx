import { translator } from './game/i18n'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { newPlayer, load, persist, regenerate, storageKey } from './game/account'
import { enter, type RecordInput } from './game/battle'
import { configure } from './game/audio'
import { ctx, type Page, type Context, art } from './ui/common'
import { Lobby } from './ui/Lobby'
import { FrameDefs } from './ui/Frame'
import { CharacterSelect } from './ui/CharacterSelect'
import { Formation, Heroes, Equipment } from './ui/Roster'
import { Adventure, Other, Summon } from './ui/Pages'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/lora/latin-600.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/noto-sans-thai/thai-500.css'
import './style.css'
// CSS resolves relative URLs from the stylesheet folder, not the page.
document.documentElement.style.setProperty(
  '--abbey',
  'url("' + new URL(art.scenes.abbey, document.baseURI).href + '")',
)
const Fight = lazy(() => import('./ui/Fight'))
const Sandbox = import.meta.env.DEV ? lazy(() => import('./ui/Sandbox')) : null
function fit() {
  const w = innerWidth,
    h = innerHeight
  const s = Math.min(w / 1600, h / 900)
  return {
    transform: 'translate(-50%,-50%) scale(' + s + ')',
    height: Math.min(1100, h / s),
    width: Math.min(1870, w / s),
  }
}
let broken = false
function restore() {
  try {
    return load(localStorage)
  } catch {
    broken = true
    return newPlayer()
  }
}
function App() {
  const [size, resize] = useState(fit),
    [a, set] = useState(restore),
    current = useRef(a)
  const [stack, nav] = useState<Page[]>(['lobby']),
    page = stack.at(-1)!
  const [hero, setHero] = useState(a.lead),
    [note, toast] = useState(''),
    timer = useRef(0)
  const [fight, setFight] = useState<{ run: RecordInput; replay: boolean; repeating: boolean }>()
  const message = (s: string) => {
    toast(s)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => toast(''), 2600)
  }
  const t = translator(a.settings.th)
  const go: Context['go'] = (p, id) => {
    if (id !== undefined) setHero(id)
    nav((arr) => {
      const pages: Page[] = arr.filter((x) => x !== 'battle')
      return pages.includes(p) ? pages.slice(0, pages.indexOf(p) + 1) : [...pages, p]
    })
  }
  const back = () => nav((arr) => (arr.length > 1 ? arr.slice(0, -1) : arr))
  const update: Context['update'] = (fn, label = page) => {
    const draft = structuredClone(current.current)
    regenerate(draft)
    if (fn(draft) === false) {
      message(t('check_the_requirements_and_your_resources'))
      return false
    }
    try {
      if (broken && label !== 'Restore') throw Error()
      persist(localStorage, draft, label)
      broken = false
    } catch {
      message(t('storage_unavailable_changes_are_temporary'))
    }
    if (draft.lead !== current.current.lead) setHero(draft.lead)
    current.current = draft
    set(draft)
    return true
  }
  const deleteSave = () => {
    // The normal update path would immediately write a replacement save.
    try {
      localStorage.removeItem(storageKey)
    } catch {
      return false
    }
    const player = newPlayer()
    player.settings.th = current.current.settings.th
    broken = false
    current.current = player
    set(player)
    setHero(player.lead)
    setFight(undefined)
    nav(['lobby'])
    toast('')
    return true
  }
  const start: Context['start'] = (i, diff = 0, mode = 'campaign', record, repeating = false) => {
    let run = record
    if (
      !run &&
      !update((d) => {
        run = enter(d, i, diff, mode)
        return !!run
      }, 'Battle')
    )
      return
    setFight({ run: run!, replay: !!record, repeating })
    go('battle')
  }
  useEffect(() => {
    const rescale = () => resize(fit())
    window.addEventListener('resize', rescale)
    const interval = setInterval(() => {
      const v = structuredClone(current.current)
      regenerate(v)
      if (v.energy !== current.current.energy) {
        current.current = v
        set(v)
      }
    }, 10000)
    return () => {
      window.removeEventListener('resize', rescale)
      clearInterval(interval)
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = a.settings.th ? 'th' : 'en'
    configure(a.settings, page === 'battle')
  }, [page, a.settings])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || page === 'battle') return
      const close = document.querySelector<HTMLButtonElement>('.close')
      if (close) close.click()
      else back()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [page])
  const title = t('beyond_the_north')
  return (
    <ctx.Provider value={{ a, go, back, hero, setHero, update, deleteSave, start, toast: message }}>
      <main
        style={{ ...size, backgroundImage: 'url(' + art.scenes.lobby + ')' }}
        className={a.settings.low ? 'low' : ''}
      >
        <FrameDefs />
        <Suspense fallback={<div className="loading">{title}</div>}>
          {a.choosing ? (
            <CharacterSelect />
          ) : page === 'lobby' ? (
            <Lobby />
          ) : page === 'heroes' ? (
            <Heroes />
          ) : page === 'formation' ? (
            <Formation />
          ) : page === 'equipment' ? (
            <Equipment />
          ) : page === 'adventure' ? (
            <Adventure />
          ) : page === 'summon' ? (
            <Summon />
          ) : page === 'battle' && fight ? (
            <Fight key={fight.run.id + '-' + fight.replay} {...fight} />
          ) : page === 'sandbox' && Sandbox ? (
            <Sandbox />
          ) : (
            <Other page={page} />
          )}
        </Suspense>
        {note && (
          <div role="status" className="toast" key={note}>
            {note}
          </div>
        )}
      </main>
      <aside className="rotate">{t('rotate_your_device_for_landscape_play')}</aside>
    </ctx.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

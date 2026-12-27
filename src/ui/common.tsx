import { activeSlots, signatureSlot, type SkillRow } from '../game/combat'
import { translator } from '../game/i18n'
import React, { createContext, useContext } from 'react'
import { ChevronLeft, Home, X, Plus } from 'lucide-react'
import { C, H, J, S, gear } from '../game/data'
import { type Save, type Item } from '../game/account'
import { skillRatio, type RecordInput, type Mode } from '../game/battle'
import { art } from '../game/assets'
import { Frame } from './Frame'
export { art }
export type Page =
  | 'lobby'
  | 'heroes'
  | 'formation'
  | 'equipment'
  | 'summon'
  | 'challenge'
  | 'shop'
  | 'quests'
  | 'events'
  | 'guild'
  | 'adventure'
  | 'battle'
  | 'profile'
  | 'settings'
  | 'mail'
  | 'sandbox'
export type Context = {
  a: Save
  go: (p: Page, hero?: number) => void
  update: (fn: (draft: Save) => boolean | void, label?: string) => boolean
  hero: number
  setHero: (i: number) => void
  start: (i: number, d?: number, mode?: Mode, record?: RecordInput, repeat?: boolean) => void
  toast: (s: string) => void
  deleteSave: () => boolean
  back: () => void
}
export const ctx = createContext<Context>(null!)
export function useGame() {
  const value = useContext(ctx),
    a = value.a,
    th = a.settings.th
  const t = translator(th)
  const local = (v: { name: string; thai: string }) => t(v.name, v.thai)
  const name = (i: number) => a.names[i] ?? H[i].name
  const fmt = (n: number) => n.toLocaleString(th ? 'th-TH' : 'en-US')
  const job = (id: number) => local(J[H[id].job])
  const rarity = (id: number) => (th ? C.rarityThai : C.rarity)[H[id].rarity]
  const element = (id: number) => (th ? C.elementsThai : C.elements)[H[id].element]
  const gearName = (it: Item) =>
    th
      ? C.slotsThai[gear[it.base].icon] + C.sets[gear[it.base].set].thai
      : local(C.sets[gear[it.base].set]) + ' ' + C.slots[gear[it.base].icon]
  return { ...value, t, th, local, fmt, name, job, rarity, element, gearName }
}
export function Icon({
  n,
  size = 44,
  item = false,
  material = false,
}: {
  n: number
  size?: number
  item?: boolean
  material?: boolean
}) {
  return (
    <img
      className="icon"
      draggable={false}
      width={size}
      height={size}
      src={(material ? art.materials : item ? art.items : art.icons)[n]}
      alt=""
    />
  )
}
export function Portrait({ id, size = 72 }: { id: number; size?: number }) {
  const { a } = useGame()
  const [x, y] = art.sprites[id].face
  return (
    <span className="portrait" style={{ width: size, height: size }}>
      <span className="crop">
        <img
          draggable={false}
          src={art.sprites[id].body}
          style={{
            filter: 'hue-rotate(' + (a.dyes[id] || 0) + 'deg)',
            left: 50 + '%',
            top: '45%',
            transform: 'translate(-' + x + '%,-' + y + '%)',
          }}
          alt=""
        />
      </span>
      <Frame tier={H[id].rarity} />
    </span>
  )
}
export function Model({ id, dye, grounded = false }: { id: number; dye?: number; grounded?: boolean }) {
  const { a } = useGame()
  const { body, stand } = art.sprites[id]
  const [x, y] = stand
  // Move the painted feet, rather than the image edge, onto the floor point.
  const place = 'translate(' + (50 - x) + '%,' + (100 - y) + '%)'
  const origin = x + '% ' + y + '%'
  return (
    <span
      className={grounded ? 'model grounded' : 'model'}
      style={{ filter: (dye ?? a.dyes[id]) ? 'hue-rotate(' + (dye ?? a.dyes[id]) + 'deg)' : '' }}
    >
      {grounded && (
        <img
          className="cast-shadow"
          draggable={false}
          src={body}
          alt=""
          style={{ transform: place + ' skewX(38deg) scaleY(-0.26)', transformOrigin: origin }}
        />
      )}
      <img
        draggable={false}
        src={body}
        alt=""
        style={{
          animationDelay: -id * 0.71 + 's',
          ...(grounded && { transform: place, transformOrigin: origin }),
        }}
      />
    </span>
  )
}
export function Line({ n, total, mp = false }: { n: number; total: number; mp?: boolean }) {
  return (
    <div className={'meter ' + (mp ? 'mp' : '')}>
      <i style={{ width: Math.min(100, (n / total) * 100) + '%' }} />
    </div>
  )
}
export function Cost({
  gold = 0,
  crystal = 0,
  energy = 0,
  item = -1,
  count = 1,
}: {
  gold?: number
  crystal?: number
  energy?: number
  item?: number
  count?: number
}) {
  const { fmt } = useGame()
  return (
    <span className="cost">
      {gold > 0 && (
        <>
          <Icon n={11} size={25} />
          {fmt(gold)}
        </>
      )}
      {crystal > 0 && (
        <>
          <Icon n={13} size={25} />
          {fmt(crystal)}
        </>
      )}
      {energy > 0 && (
        <>
          <Icon n={12} size={25} />
          {energy}
        </>
      )}
      {item >= 0 && (
        <>
          <Icon material n={C.goods[item].icon} size={24} />
          {count}
        </>
      )}
    </span>
  )
}
export function Resources() {
  const { a, fmt, t, go } = useGame()
  return (
    <div className="resources">
      {[
        [12, a.energy + '/' + C.maxEnergy, t('stamina')],
        [11, fmt(a.gold), t('gold')],
        [13, fmt(a.crystal), t('crystals')],
      ].map(([i, n, title]) => (
        <button
          key={i}
          aria-label={String(title)}
          title={String(title)}
          onClick={() => go(i === 13 ? 'quests' : 'shop')}
        >
          <Icon n={+i} />
          <b>{n}</b>
          <span>
            <Plus size={19} strokeWidth={3} />
          </span>
        </button>
      ))}
    </div>
  )
}
export function Header({ title }: { title: string }) {
  const { back, go, t } = useGame()
  return (
    <header>
      <button aria-label={t('back_2')} className="round" onClick={back}>
        <ChevronLeft />
      </button>
      <h1>{title}</h1>
      <div className="spacer" />
      <Resources />
      <button className="round" aria-label={t('home')} onClick={() => go('lobby')}>
        <Home />
      </button>
    </header>
  )
}
export function Panel({
  title,
  children,
  extra = '',
}: React.PropsWithChildren<{ title: string; extra?: string }>) {
  return (
    <section className={'page ' + extra}>
      <Header title={title} />
      <div className="body">{children}</div>
    </section>
  )
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: React.PropsWithChildren<{ title: string; close: () => void; wide?: boolean }>) {
  const { t } = useGame()
  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={'dialog panel' + (wide ? ' wide' : '')} role="dialog" aria-label={title}>
        <button className="close round" aria-label={t('close')} onClick={close}>
          <X />
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
export function Tabs({
  names,
  active,
  set,
}: {
  names: string[]
  active: number
  set: (n: number) => void
}) {
  return (
    <div className="tabs">
      {names.map((s, i) => (
        <button key={i} className={active === i ? 'on' : ''} onClick={() => set(i)}>
          {s}
        </button>
      ))}
    </div>
  )
}
export function HeroSelect({ value, set }: { value: number; set: (n: number) => void }) {
  const { name, a } = useGame()
  return (
    <select value={value} onChange={(e) => set(+e.target.value)}>
      {Object.values(a.heroes).map((h) => (
        <option key={h.id} value={h.id}>
          {name(h.id)} · Lv. {h.level}
        </option>
      ))}
    </select>
  )
}
const effectLabels: Record<string, string[]> = {
  damage: ['Damage', 'โจมตี'],
  heal: ['Restore HP', 'ฟื้นพลัง'],
  revive: ['Revive', 'คืนชีพ'],
  shield: ['Shield', 'โล่'],
  dispel: ['Dispel', 'ลบสถานะ'],
  stun: ['Stun', 'มึนงง'],
  burn: ['Burn', 'เผาไหม้'],
  freeze: ['Freeze', 'แช่แข็ง'],
  poison: ['Poison', 'พิษ'],
  taunt: ['Taunt', 'ยั่วยุ'],
  summon: ['Summon wisp', 'เรียกภูต'],
  silence: ['Silence', 'ใบ้'],
  expose: ['Vulnerability', 'รับความเสียหายเพิ่ม'],
  immunity: ['Immunity', 'ภูมิคุ้มกัน'],
  invulnerable: ['Invulnerable', 'อมตะ'],
  regen: ['Regeneration', 'ฟื้นฟูต่อเนื่อง'],
  sleep: ['Sleep', 'หลับ'],
  blind: ['Blind', 'ตาบอด'],
  confusion: ['Confusion', 'สับสน'],
  slow: ['Slow', 'เชื่องช้า'],
  bleed: ['Bleed', 'เลือดไหล'],
  fear: ['Fear', 'หวาดกลัว'],
}
export function effectName(effect: string, th: boolean) {
  return effectLabels[effect]?.[+th] ?? effect
}
const scopeLabels = { allies: ['party', 'ทั้งทีม'], foes: ['all foes', 'ศัตรูทั้งหมด'] }
export function skillEffects(row: SkillRow, th: boolean) {
  return row.effects
    .map(({ kind, status, to }) => {
      let label = effectName(status ?? kind, th)
      if (to === 'allies' || to === 'foes') label += ' (' + scopeLabels[to][+th] + ')'
      else if (kind === 'damage' && row.aim === 'back') label += th ? ' (แนวหลัง)' : ' (backline)'
      return kind === 'damage' && row.hits ? label + ' ×' + row.hits : label
    })
    .join(' + ')
}
export function SkillInfo({ id, slot }: { id: number; slot: number }) {
  const { a, local, t } = useGame(),
    s = S[J[H[id].job].skills[slot]],
    h = a.heroes[id]
  return (
    <div className="skillinfo">
      <small>{t(activeSlots[slot])}</small>
      <br />
      <b>
        {local(s)} · Lv. {h.skills[slot] + 1}
      </b>{' '}
      <span>
        {skillEffects(s, a.settings.th)} ·{' '}
        {Math.round(skillRatio(s.power, h.skills[slot], h.awake && slot === signatureSlot) * 100)}% ·{' '}
        {s.mana} MP · {s.cd}s
      </span>
    </div>
  )
}
export function Particles({ count = 32 }: { count?: number }) {
  const { a } = useGame()
  return (
    <div className="particles">
      {Array.from({ length: a.settings.low ? 6 : count }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + '%',
            top: ((i * 59) % 95) + 5 + '%',
            animationDelay: -(i * 0.93) + 's',
            animationDuration: 5 + ((i * 7) % 9) + 's',
          }}
        />
      ))}
    </div>
  )
}

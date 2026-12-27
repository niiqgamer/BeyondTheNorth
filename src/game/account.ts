import { playerSave } from './schema'
import { C, H, isProtagonist, companions, gear, job, random, type Stat, maps } from './data'
import type { RecordInput } from './battle'

export type Hero = {
  id: number
  level: number
  xp: number
  rank: number
  plus: number
  bond: number
  limit: number
  awake: boolean
  path: number
  skills: number[]
  star: boolean
  lock: boolean
}
export type Item = {
  uid: number
  base: number
  rank: number
  plus: number
  owner: number
  lock: boolean
  gem: boolean
  roll: number
}
export type Save = {
  choosing?: boolean
  version: number
  name: string
  names: Record<number, string>
  dyes: Record<number, number>
  lead: number
  preset: number
  parties: number[][]
  heroes: Record<number, Hero>
  items: Item[]
  next: number
  gold: number
  crystal: number
  energy: number
  regen: number
  /* When the idle treasure was last collected, in epoch milliseconds. */
  idle: number
  bag: number[]
  fragments: number[]
  stars: number[][]
  xp: number
  counts: Record<string, number>
  claimed: string[]
  pulls: number[]
  history: number[]
  transactions: string[]
  battle: number
  paid: number
  records: { run: RecordInput; win: boolean; stars: number }[]
  event: boolean
  settings: {
    th: boolean
    music: number
    sfx: number
    low: boolean
    shake: boolean
    auto: boolean
    ult: boolean
    speed: number
  }
  tower: number
  expedition: null | { id: number; end: number }
  guild: string
  marks: number
}
export function recruit(a: Save, id: number) {
  if (a.heroes[id]) {
    a.fragments[id] += C.duplicates
    return false
  }
  a.heroes[id] = {
    id,
    xp: 0,
    level: 1,
    rank: 0,
    plus: 0,
    bond: 0,
    limit: 0,
    awake: false,
    path: 0,
    skills: [0, 0, 0],
    star: false,
    lock: false,
  }
  return true
}
export function choose(a: Save, id: number, name: string) {
  if (!isProtagonist(id) || !name.trim()) return false
  if (!a.heroes[id]) recruit(a, id)
  a.parties = a.parties.map((p) => p.map((x) => (x === a.lead ? id : x)))
  delete a.choosing
  a.lead = id
  a.name = name.trim().slice(0, 16)
  a.names[id] = a.name
  return true
}
export function makeItem(a: Save, base: number, rank: number, rng = Math.random) {
  const it: Item = {
    uid: ++a.next,
    base,
    rank,
    plus: 0,
    owner: -1,
    lock: false,
    gem: false,
    roll: 1 + Math.floor(rng() * 5),
  }
  a.items.push(it)
  return it
}
export function fresh(now = Date.now()): Save {
  const a: Save = {
    version: 2,
    name: 'Caelan',
    names: { 0: 'Caelan' },
    dyes: {},
    lead: 0,
    preset: 0,
    parties: [C.party.slice(), C.party.slice(), C.party.slice()],
    heroes: {},
    items: [],
    next: 0,
    ...C.initial,
    bag: C.initial.bag.slice(),
    regen: now,
    idle: now,
    fragments: H.map(() => 0),
    stars: C.difficulty.map(() => maps.map(() => 0)),
    xp: 0,
    counts: {},
    claimed: [],
    pulls: C.banners.map(() => 0),
    history: [],
    transactions: [],
    battle: 0,
    paid: 0,
    records: [],
    event: false,
    tower: 0,
    expedition: null,
    guild: '',
    marks: 0,
    settings: {
      th: false,
      music: 26,
      sfx: 48,
      low: false,
      shake: true,
      auto: true,
      ult: true,
      speed: 1,
    },
  }
  for (const id of [...C.party, C.starter]) recruit(a, id)
  for (const id of [0, 1, 2, 3, 4, 6, 7, 12, 18, 24, 16, 29]) makeItem(a, id, 1 + (id % 3), () => 0.5)
  return a
}
export function campaignStage(
  a: Save,
  difficulty = a.records.find((x) => x.run.mode === 'campaign')?.run.diff ?? 0,
) {
  const index = Math.min(maps.length - 1, a.stars[difficulty].filter(Boolean).length)
  return { difficulty, index }
}
export const party = (a: Save) => a.parties[a.preset]
export const owned = (a: Save) =>
  Object.keys(a.heroes)
    .map(Number)
    .filter((i) => !isProtagonist(i) || i === a.lead)
export const accountLevel = (a: Save) => 1 + Math.floor(a.xp / 200)
export const cap = (a: Save, h: Hero) =>
  Math.min(C.levelCap + h.rank * 5 + h.limit * 2, 8 + accountLevel(a) * 3)
export const need = (h: Hero) => C.levelXP + (h.level - 1) * C.xpGrowth
export function grantXP(a: Save, h: Hero, xp: number) {
  h.xp += xp
  while (h.xp >= need(h) && h.level < cap(a, h)) {
    h.xp -= need(h)
    h.level++
  }
  h.xp = Math.min(h.xp, need(h))
}
export function swap(a: Save, slot: number, id: number) {
  const p = party(a),
    old = p.indexOf(id)
  if (
    !a.heroes[id] ||
    slot < 0 ||
    slot >= 5 ||
    (isProtagonist(id) && id !== a.lead) ||
    (old < 0 && p[slot] === a.lead) ||
    a.expedition?.id === id
  )
    return false
  if (old >= 0) p[old] = p[slot]
  p[slot] = id
  return true
}
export function suggest(a: Save) {
  const ids = owned(a)
    .filter((id) => id !== a.lead && id !== a.expedition?.id)
    .sort((x, y) => power(a, y) - power(a, x))
  const team = [a.lead]
  for (const j of [4, 0, 1, 3]) {
    const pick = ids.find((i) => H[i].job === j && !team.includes(i))
    if (!team.some((i) => H[i].job === j) && pick !== undefined) team.push(pick)
  }
  a.parties[a.preset] = [...new Set([...team, ...ids])].slice(0, 5).sort((x, y) => H[x].job - H[y].job)
}
export const worn = (a: Save, id: number) => a.items.filter((x) => x.owner === id)
export const value = (it: Item) =>
  Math.round(gear[it.base].base * (1 + it.rank * 0.14 + it.plus * 0.18 + (it.gem ? 0.25 : 0)))
export function stats(a: Save, id: number, preview?: Item) {
  const h = a.heroes[id],
    j = job(id)
  const mult =
    1 +
    (h.level - 1) * C.levelGain * H[id].growth +
    h.rank * 0.2 +
    h.plus * 0.055 +
    h.limit * 0.1 +
    Math.min(50, h.bond) * 0.002 +
    H[id].rarity * 0.025
  const v = { atk: j.atk * mult, def: j.def * mult, hp: j.hp * mult, crit: C.critChance, sustain: 0 }
  const pieces = C.sets.map(() => 0)
  const equipped = worn(a, id)
  for (const it of preview
    ? [...equipped.filter((i) => gear[i.base].slot !== gear[preview.base].slot), preview]
    : equipped) {
    const g = gear[it.base]
    v[g.stat as Stat] += value(it)
    v.atk += it.roll
    pieces[g.set]++
  }
  for (const set of C.sets) {
    const n = Math.floor(pieces[set.id] / 2),
      k = set.bonus as keyof typeof v
    if (k === 'crit' || k === 'sustain') v[k] += 0.07 * n
    else v[k] *= 1 + 0.1 * n
  }
  if (h.path === 1) v.atk *= 1.15
  if (h.path === 2) v.hp *= 1.22
  if (h.awake) v.sustain += 0.1
  return { ...v, hp: Math.round(v.hp), atk: Math.round(v.atk), def: Math.round(v.def) }
}
export function power(a: Save, id: number) {
  const v = stats(a, id)
  return Math.round(v.hp * 0.45 + v.atk * 6 + v.def * 3 + v.crit * 300 + v.sustain * 400)
}
export const teamPower = (a: Save) => party(a).reduce((v, i) => v + power(a, i), 0)
export function matches(id: number, it: Item) {
  const jobs = gear[it.base].jobs
  return !jobs.length || jobs.includes(H[id].job)
}
export function equip(a: Save, id: number, it: Item) {
  if (
    !a.heroes[id] ||
    a.heroes[it.owner]?.lock ||
    a.heroes[id].lock ||
    !a.items.includes(it) ||
    !matches(id, it)
  )
    return false
  const old = worn(a, id).find((x) => gear[x.base].slot === gear[it.base].slot)
  if (old) old.owner = -1
  if (old !== it) it.owner = id
  return true
}
export function spend(a: Save, gold: number, item = -1, count = 0) {
  if (gold < 0 || a.gold < gold || count < 0 || (count && (a.bag[item] ?? 0) < count)) return false
  a.gold -= gold
  if (count) a.bag[item] -= count
  return true
}
export function dismantle(a: Save, uids: number[]) {
  const eligible = a.items.filter((x) => uids.includes(x.uid) && !x.lock && x.owner === -1)
  if (!eligible.length) return false
  for (const it of eligible) a.bag[1] += 2 + it.rank + it.plus
  a.items = a.items.filter((it) => !eligible.includes(it))
  return true
}
export function improve(a: Save, it: Item, mode: 'refine' | 'socket' | 'reroll') {
  if (!a.items.includes(it)) return false
  if (mode === 'refine') {
    if (it.plus >= 12 || !spend(a, C.upgrade.refine * (1 + it.plus), 1, it.plus + 1)) return false
    it.plus++
  } else if (mode === 'socket') {
    if (it.gem || !spend(a, C.upgrade.socket, 4, 1)) return false
    it.gem = true
  } else {
    if (!spend(a, C.upgrade.reroll, 6, 1)) return false
    it.roll = 1 + Math.floor(Math.random() * 5)
  }
  return true
}
export type Training = 'level' | 'enhance' | 'ascend' | 'awaken' | 'limit' | 'skill' | 'gift'
export function price(h: Hero, what: Training, slot = 0) {
  const p = C.upgrade
  return {
    level: [p.level, 0, 1],
    enhance: [p.enhance * (h.plus + 1), 1, 2 + h.plus],
    ascend: [p.ascend * (h.rank + 1), 2, 3 + h.rank],
    awaken: [p.awaken, 5, 3],
    limit: [p.limit, 2, 2],
    skill: [p.skill, 7, h.skills[slot] + 1],
    gift: [0, 3, 1],
  }[what]
}
export function train(a: Save, id: number, what: Training, slot = 0) {
  const h = a.heroes[id]
  if (!h) return false
  const [gold, item, count] = price(h, what, slot)
  if (
    (what === 'level' && h.level >= cap(a, h)) ||
    (what === 'enhance' && h.plus >= 10) ||
    (what === 'ascend' && (h.rank >= 5 || h.level < 5 * (h.rank + 1))) ||
    (what === 'awaken' && (h.awake || !h.rank)) ||
    (what === 'limit' && (h.limit >= 5 || (!isProtagonist(id) && a.fragments[id] < 10))) ||
    (what === 'skill' && !(h.skills[slot] < 5)) ||
    (what === 'gift' && h.bond >= 50) ||
    !spend(a, gold, item, count)
  )
    return false
  switch (what) {
    case 'level':
      grantXP(a, h, need(h))
      break
    case 'enhance':
      h.plus++
      break
    case 'ascend':
      h.rank++
      break
    case 'awaken':
      h.awake = true
      break
    case 'limit':
      if (!isProtagonist(id)) a.fragments[id] -= 10
      h.limit++
      break
    case 'skill':
      h.skills[slot]++
      break
    case 'gift':
      h.bond = Math.min(h.bond + 5, 50)
      break
  }
  countQuest(a, 'train')
  return true
}
export function draw(a: Save, b: number, n: 1 | 10, rng = Math.random) {
  const banner = C.banners[b]
  if (!banner || ![1, 10].includes(n) || a.crystal < banner.cost * n) return []
  a.crystal -= banner.cost * n
  const pulls = []
  for (let i = 0; i < n; i++) {
    const total = banner.weights.reduce((x, y) => x + y)
    let roll = rng() * total
    const id =
      ++a.pulls[b] % C.pity === 0
        ? banner.featured
        : companions[banner.weights.findIndex((w) => (roll -= w) < 0)].id
    pulls.push({ id, fresh: recruit(a, id) })
    a.history = [id, ...a.history].slice(0, 80)
    countQuest(a, 'summon')
  }
  return pulls
}
export function regenerate(a: Save, now = Date.now()) {
  // A corrected device clock must not leave the treasure waiting for a future date.
  a.idle = Math.min(a.idle, now)
  const step = C.regenSeconds * 1000
  const n = Math.floor((now - a.regen) / step)
  if (a.energy >= C.maxEnergy) a.regen = now
  else if (n > 0) {
    a.energy = Math.min(C.maxEnergy, a.energy + n)
    a.regen += n * step
  }
}
export function idleLoot(a: Save, now = Date.now()) {
  const limit = C.idle.hours * 60
  const minutes = Math.max(0, Math.min(limit, Math.floor((now - a.idle) / 60000)))
  const { loot } = maps[Math.max(0, a.stars[0].filter(Boolean).length - 1)]
  const earn = (perHour: number) => Math.floor((minutes / 60) * perHour)
  return {
    minutes,
    full: minutes === limit,
    gold: earn(loot.gold * C.idle.gold),
    crystal: earn(C.idle.crystal),
    goods: [
      [1, earn(loot.ore * C.idle.ore)],
      [0, earn(C.idle.tonic)],
    ],
  }
}
export function collectIdle(a: Save, now = Date.now()) {
  const { gold, crystal, goods } = idleLoot(a, now)
  if (!gold) return false
  a.gold += gold
  a.crystal += crystal
  for (const [item, n] of goods) a.bag[item] += n
  a.idle = now
  return true
}
export function questKey(index: number, now = Date.now()) {
  const q = C.quests[index],
    day = Math.floor(now / 86400000)
  return (
    index +
    '-' +
    (q.period === 'daily' ? day : q.period === 'weekly' ? Math.floor((day + 3) / 7) : 'ever')
  )
}
export function countQuest(a: Save, metric: string) {
  C.quests
    .filter((q) => q.metric === metric)
    .forEach((q) => {
      const k = questKey(q.id)
      a.counts[k] = (a.counts[k] || 0) + 1
    })
}
export function progress(a: Save, i: number) {
  const q = C.quests[i],
    key = questKey(i)
  return {
    done: a.claimed.includes(key),
    value: Math.min(
      q.goal,
      q.metric === 'login'
        ? 1
        : q.metric === 'stage'
          ? a.stars[0].filter(Boolean).length
          : a.counts[key] || 0,
    ),
  }
}
export function claim(a: Save, i: number) {
  const q = C.quests[i],
    { done, value } = progress(a, i)
  if (done || value < q.goal) return false
  a.crystal += q.crystal
  a.gold += q.gold
  a.claimed.push(questKey(i))
  if (q.period === 'story') recruit(a, i === 5 ? 13 : 14)
  return true
}
export function unlock(a: Save, d: number, i: number) {
  return !!maps[i] && !!a.stars[d] && (!i || a.stars[d][i - 1] > 0) && (!d || a.stars[d - 1][i] > 0)
}
export function settle(a: Save, run: RecordInput, stars: number) {
  if (run.id !== a.battle || run.id <= a.paid || !Number.isInteger(stars) || stars < 0 || stars > 3)
    return
  a.paid = run.id
  a.records = [{ run, win: stars > 0, stars }, ...a.records].slice(0, 20)
  if (!stars) return
  const { stage: i, diff: d, mode } = run,
    s = maps[i],
    loot = s.loot,
    rng = random(run.seed)
  const first = mode === 'campaign' && !a.stars[d][i]
  const gold = loot.gold * (1 + d) + (mode === 'gold' ? C.economy.treasury : 0),
    crystal = first
      ? loot.crystal
      : mode === 'tower'
        ? C.economy.towerCrystals
        : C.economy.repeatCrystals,
    xp = loot.xp * (d + 1),
    ore = loot.ore + (mode === 'ore' ? C.economy.mine : 0)
  if (mode === 'campaign') a.stars[d][i] = Math.max(stars, a.stars[d][i])
  if (mode === 'tower') a.tower++
  if (a.guild) a.marks += C.economy.guildMarks
  a.gold += gold
  a.crystal += crystal
  a.bag[1] += ore
  a.bag[0] += 2
  a.bag[7]++
  a.xp += xp
  const rare = (i + 1) % 5 === 0
  const fragmentHero = rare ? companions[Math.floor(rng() * companions.length)].id : -1
  if (rare) {
    a.bag[8]++
    a.bag[2] += C.economy.bossShards
    a.fragments[fragmentHero] += C.raidFragments
  }
  for (const { art: id } of run.team) {
    const h = a.heroes[id]
    grantXP(a, h, xp)
    h.bond = Math.min(h.bond + 1, 50)
  }
  countQuest(a, 'wins')
  const base = Math.floor(rng() * gear.length)
  const item =
    rng() < loot.drop
      ? makeItem(a, base, Math.min(6, 1 + d + Math.floor(i / 4) + Math.floor(rng() * 2)), rng)
      : undefined
  return { first, gold, crystal, xp, ore, item, rare, fragmentHero }
}

export const storageKey = 'north.sunspire.v2'
export function newPlayer() {
  const player = fresh()
  player.choosing = true
  player.settings.th = /^th(-|$)/i.test(globalThis.navigator?.language ?? '')
  return player
}
export function load(db: Storage): Save {
  const raw = db.getItem(storageKey)
  return raw ? parseSave(raw) : newPlayer()
}
export function parseSave(raw: string): Save {
  const saved = JSON.parse(raw)
  if (![1, 2].includes(saved?.version)) throw Error('Save version')
  // Saves predating Rogue have no fragment counter for hero 18.
  if (Array.isArray(saved.fragments) && saved.fragments.length === 18) saved.fragments.push(0)
  const defaults = fresh()
  const a: Save = playerSave.parse({
    ...saved,
    version: 2,
    names: saved.names ?? { [saved.lead]: saved.name },
    dyes: saved.dyes ?? {},
    // Saves predating idle treasure start gathering now.
    idle: saved.idle ?? Date.now(),
    settings: { ...defaults.settings, ...saved.settings },
  })
  regenerate(a)
  return a
}
export function persist(db: Storage, a: Save, label: string) {
  a.transactions = [
    new Date().toISOString().slice(0, 16).replace('T', ' ') +
      ' · ' +
      label +
      ' · ' +
      a.gold +
      ' / ' +
      a.crystal,
    ...a.transactions,
  ].slice(0, 60)
  db.setItem(storageKey, JSON.stringify(a))
}

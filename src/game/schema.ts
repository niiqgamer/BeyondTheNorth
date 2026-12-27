import { z } from 'zod'
import { C, H, J, isProtagonist, currentRules, gear, maps } from './data'

const natural = z.int().min(0)
const index = (list: unknown[]) => natural.max(list.length - 1)
const profile = natural.refine(isProtagonist)
const hero = index(H)
const name = z.string().trim().min(1).max(16)
// Legacy saves had two Upper skills. Keep the higher rank and move Signature to slot 2.
const ranks = z.array(natural.max(5)).min(3).max(4)
function currentRanks(values: number[]) {
  return values.length === 4 ? [values[0], Math.max(values[1], values[2]), values[3]] : values
}
const heroProgress = z.object({
  id: hero,
  level: z.int().min(1).max(45),
  xp: natural,
  rank: natural.max(5),
  plus: natural.max(10),
  bond: natural.max(50),
  limit: natural.max(5),
  awake: z.boolean(),
  path: natural.max(2),
  skills: ranks.transform(currentRanks),
  star: z.boolean(),
  lock: z.boolean(),
})
const equipment = z.object({
  uid: natural,
  base: index(gear),
  rank: index(C.gearRarity),
  plus: natural.max(12),
  owner: z.union([z.literal(-1), hero]),
  lock: z.boolean(),
  gem: z.boolean(),
  roll: natural.min(1).max(5),
})
const unit = z.object({
  name,
  art: hero,
  dye: z.number().default(0),
  job: index(J),
  element: index(C.elements),
  level: natural.max(45).default(0),
  levels: ranks,
  boss: z.literal(false),
  awake: z.boolean(),
  atk: natural,
  hp: natural.min(1),
  def: natural,
  crit: z.number().nonnegative(),
  sustain: z.number().nonnegative(),
})
const cmd = z
  .object({
    tick: natural.min(1),
    kind: z.enum(['cast', 'focus', 'auto', 'ult', 'quit']),
    who: natural.max(9),
    slot: natural.max(3).optional(),
  })
  .refine((x) => x.kind !== 'cast' || (x.slot !== undefined && x.who < 5))
const battle = z
  .object({
    // Attempts recorded before multi-effect skills carry no rules version.
    rules: natural.min(1).max(currentRules).default(1),
    id: natural,
    seed: natural,
    mcId: natural.max(4).optional(),
    config: z
      .object({
        wave: z.enum(['keep', 'reset']).optional(),
        wipe: z.enum(['keep', 'reset']).optional(),
      })
      .optional(),
    stage: index(maps),
    diff: index(C.difficulty),
    mode: z.enum(['campaign', 'tower', 'gold', 'ore']),
    team: z.array(unit).length(5),
    scale: z.number().positive(),
    auto: z.boolean(),
    ult: z.boolean(),
    commands: z.array(cmd),
  })
  .refine(
    (run) =>
      run.team.every((u) => u.levels.length === run.team[0].levels.length) &&
      run.commands.every((c) => c.slot === undefined || c.slot < run.team[0].levels.length),
  )
  .transform((run) => {
    if (run.team[0].levels.length === 4) {
      for (const u of run.team) u.levels = currentRanks(u.levels)
      for (const c of run.commands) {
        if (c.kind === 'cast' && c.slot !== undefined && c.slot >= 2) c.slot--
      }
    }
    return run
  })
const settings = z.object({
  th: z.boolean(),
  music: natural.max(100),
  sfx: natural.max(100),
  low: z.boolean(),
  shake: z.boolean(),
  auto: z.boolean(),
  ult: z.boolean(),
  speed: natural.min(1).max(3),
})
const profileKey = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .refine((key) => isProtagonist(Number(key)))
const heroKey = z.string().regex(/^\d+$/)
const strings = z.array(z.string())
export const playerSave = z
  .object({
    version: z.literal(2),
    name,
    names: z.record(profileKey, name),
    dyes: z.record(profileKey, z.number().min(-360).max(360)),
    lead: profile,
    preset: natural.max(2),
    parties: z.array(z.array(hero).length(5)).length(3),
    heroes: z.record(heroKey, heroProgress),
    items: z.array(equipment),
    next: natural,
    gold: natural,
    crystal: natural,
    energy: natural,
    regen: natural,
    idle: natural,
    bag: z.array(natural).length(C.goods.length),
    fragments: z.array(natural).length(H.length),
    stars: z.array(z.array(natural.max(3)).length(maps.length)).length(C.difficulty.length),
    xp: natural,
    counts: z.record(z.string(), natural),
    claimed: strings,
    pulls: z.array(natural).length(C.banners.length),
    history: z.array(hero),
    transactions: strings,
    battle: natural,
    paid: natural,
    records: z.array(z.object({ run: battle, win: z.boolean(), stars: natural.max(3) })).max(20),
    event: z.boolean(),
    settings,
    tower: natural,
    expedition: z.object({ id: hero.refine((id) => !isProtagonist(id)), end: natural }).nullable(),
    guild: z.string().max(20),
    marks: natural,
  })
  .refine((a) => {
    if (
      a.paid > a.battle ||
      !a.names[a.lead] ||
      Object.entries(a.heroes).some(([k, h]) => String(h.id) !== k)
    )
      return false
    if (a.expedition && !a.heroes[a.expedition.id]) return false
    if (
      a.parties.some(
        (p) =>
          !p.includes(a.lead) ||
          new Set(p).size !== 5 ||
          p.some((i) => !a.heroes[i] || (isProtagonist(i) && i !== a.lead)),
      )
    )
      return false
    if (new Set(a.items.map((it) => it.uid)).size !== a.items.length) return false
    const used = new Set<string>()
    for (const it of a.items) {
      if (it.uid > a.next) return false
      if (it.owner === -1) continue
      const g = gear[it.base],
        key = it.owner + '-' + g.slot
      if (used.has(key) || !a.heroes[it.owner] || (g.jobs.length && !g.jobs.includes(H[it.owner].job)))
        return false
      used.add(key)
    }
    return a.records.every((r) => r.run.team.every((h) => a.heroes[h.art]))
  })

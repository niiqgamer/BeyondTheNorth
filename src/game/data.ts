import { activeSlots, effectKinds, effectScopes, type SkillRow } from './combat'
import { z } from 'zod'
import C from './config.json'
import H from './heroes.json'
import J from './classes.json'
import skillRows from './skills.json'
import legacyEffects from './skills.v1.json'
import E from './enemies.json'
import maps from './stages.json'
import gear from './equipment.json'
import fx from './effects.json'
import phrases from './localization.json'
import art from './manifest.json'

// Keep saved hero IDs stable. Rogue was added after the original companions.
export const protagonists = [1, 2, 18, 3, 5, 4, 0]
export const isProtagonist = (id: number) => protagonists.includes(id)
export const companions = H.filter((h) => !isProtagonist(h.id))
const S = skillRows as SkillRow[]
export { C, H, J, S, E, maps, gear, fx }
// Bump when a change to combat rules would alter a stored replay.
export const currentRules = 2
const firstSkills = S.map((row) => ({
  ...row,
  effects:
    (legacyEffects as Pick<SkillRow, 'id' | 'effects'>[]).find((x) => x.id === row.id)?.effects ??
    row.effects,
}))
export const skillRules = (rules = 1) => (rules < 2 ? firstSkills : S)
const index = (list: unknown[]) =>
  z
    .int()
    .min(0)
    .max(list.length - 1)
const pos = z.number().positive()
const keyed = z.object({ id: z.int().nonnegative() })
const table = (schema: typeof keyed | z.ZodObject, rows: { id: number }[]) => {
  rows.forEach((row, i) => {
    schema.parse(row)
    if (row.id !== i) throw Error('Noncanonical ID ' + row.id)
  })
}
const skillEffect = z
  .strictObject({
    kind: z.enum(effectKinds),
    to: z.enum(effectScopes),
    ratio: pos.optional(),
    status: z.enum(Object.keys(fx)).optional(),
    seconds: pos.optional(),
  })
  .refine((e) => (e.kind === 'status') === !!e.status, 'Only status effects name a status')
  .refine((e) => e.status || !e.seconds, 'Only status effects have a duration')
  .refine(
    (e) => !e.status || !fx[e.status as keyof typeof fx].periodic || !!e.ratio,
    'Periodic statuses need a ratio',
  )
export function validate() {
  table(
    keyed.extend({
      name: z.string(),
      art: index(art.sprites),
      growth: pos,
      bio: z.string(),
      bioThai: z.string(),
      job: index(J),
      element: index(C.elements),
      bond: index(H),
      faction: index(C.factions),
      rarity: index(C.rarity),
    }),
    H,
  )
  table(
    keyed.extend({
      name: z.string(),
      thai: z.string(),
      icons: z.array(index(art.items)).length(activeSlots.length),
      skills: z.array(index(S)).length(activeSlots.length),
      atk: pos,
      hp: pos,
      def: pos,
      interval: pos,
    }),
    J,
  )
  table(
    keyed.extend({
      power: pos,
      cd: pos,
      mana: pos,
      aim: z.enum(['self', 'weakest', 'revive', 'back', 'foe']),
      hits: z.int().min(1).max(5).optional(),
      effects: z.array(skillEffect).min(1),
    }),
    S,
  )
  table(
    keyed.extend({
      art: index(art.sprites),
      name: z.string(),
      thai: z.string(),
      job: index(J),
      atk: pos,
      hp: pos,
      def: pos,
      element: index(C.elements),
    }),
    E,
  )
  table(
    keyed.extend({
      dialogue: z.array(z.string()).length(2),
      env: z.enum(['forest', 'abbey']),
      waves: z.array(z.array(index(E)).min(1).max(5)).min(1),
      scale: pos,
      cost: pos,
      loot: z.object({ gold: pos, xp: pos, drop: z.number().min(0).max(1) }),
    }),
    maps,
  )
  table(
    keyed.extend({
      slot: z.int().min(0).max(8),
      set: index(C.sets),
      base: pos,
      jobs: z.array(index(J)),
      stat: z.enum(['atk', 'def', 'hp']),
    }),
    gear,
  )
  for (const b of C.banners)
    z.object({ cost: pos, weights: z.array(pos).length(companions.length), featured: index(H) }).parse(b)
  z.array(index(H)).length(5).parse(C.party)
  for (const f of Object.values(fx)) z.object({ duration: pos, stacks: pos }).parse(f)
  table(keyed.extend({ goal: pos, crystal: pos, gold: pos }), C.quests)
  table(keyed.extend({ name: z.string(), icon: index(art.materials) }), C.goods)
  z.array(z.string().min(1)).length(2).array().parse(Object.values(phrases))
  z.array(index(C.elements)).length(C.elements.length).parse(C.beats)
  for (const price of Object.values(C.upgrade)) pos.parse(price)
  for (const rate of Object.values(C.idle)) pos.parse(rate)
  for (const offer of C.shop) z.object({ item: index(C.goods), gold: pos, qty: pos }).parse(offer)
  if (C.difficulty.some((n) => n <= 0) || C.defenseK <= 0 || new Set(C.party).size !== 5)
    throw Error('Bad balance configuration')
}
validate()

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export type Stat = 'atk' | 'hp' | 'def'
export const job = (id: number) => J[H[id].job]
export const formation = ['front', 'front', 'middle', 'back', 'back']
export const skills = (id: number) => job(id).skills.map((i) => S[i])

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fresh, parseSave } from '../src/game/account'
import { Battle, enter, simulate, type RecordInput, type Unit } from '../src/game/battle'
import { J, S, currentRules, validate } from '../src/game/data'

// Cast one skill of the given class from slot 0 with misses, resistance and other units held still.
function cast(job: number, slot: number, prepare?: (b: Battle, caster: Unit) => void) {
  const run = enter(fresh(), 0, 0, 'campaign', 7)!
  run.auto = false
  run.team[0].job = job
  run.team[0].crit = 0
  const b = new Battle(run)
  for (const u of b.units) {
    u.next = 0
    u.mp = 100
    u.resist = u.evasion = 0
    u.hp = u.max = 100000
    for (const skill of [...u.skills, u.basic]) skill.cooldown_remaining = 1000
  }
  const caster = b.units[0]
  caster.skills[slot].cooldown_remaining = 0
  prepare?.(b, caster)
  b.command('cast', 0, slot)
  const last = caster.skills[slot].hit_frames.at(-1)!
  while (b.tick <= last) b.step()
  return { b, caster, foes: b.units.filter((u) => u.enemy) }
}
const has = (u: Unit) => Object.keys(u.effects).sort()

test('one skill damages its target, stuns it and taunts for the caster', () => {
  const { b, caster, foes } = cast(0, 0)
  const target = foes.find((u) => u.hp < u.max)!
  assert.deepEqual(has(target), ['stun'])
  assert.deepEqual(has(caster), ['taunt'])
  assert.equal(caster.effects.taunt!.end, b.tick + 2 * 20)
  // Enemies prefer the taunting unit over the ordinary front target.
  b.units[1].hp = 1
  assert.equal(b.select(foes[0], 'foe'), caster)
})

test('multiple hits repeat every effect and stack statuses', () => {
  // Bladefighters always have some critical chance, so either damage event counts.
  const { b, foes } = cast(1, 0)
  assert.equal(b.events.filter((e) => ['hit', 'crit'].includes(e.type) && e.from === 0).length, 2)
  assert.equal(foes.find((u) => u.effects.bleed)!.effects.bleed!.stacks, 2)
})

test('group effects reach every living target', () => {
  const { foes } = cast(2, 1)
  assert.ok(foes.length > 1)
  assert.ok(foes.every((u) => u.hp < u.max && u.effects.slow))
})

test('dispel strips enemy buffs before the following status lands', () => {
  const { b } = cast(5, 1, (b, caster) => {
    const target = b.select(caster, 'foe')!
    b.apply(target, target, 'immunity', 0, 60)
    b.apply(target, target, 'regen', 1, 60)
    b.focus = target.id
  })
  assert.deepEqual(has(b.units[b.focus]), ['silence'])
})

test('party dispel keeps helpful statuses and grants immunity', () => {
  const { b } = cast(4, 1, (b) => {
    b.apply(b.units[5], b.units[2], 'poison', 1, 60)
    b.apply(b.units[2], b.units[2], 'regen', 1, 60)
  })
  assert.deepEqual(has(b.units[2]), ['immunity', 'regen'])
  assert.deepEqual(has(b.units[3]), ['immunity'])
})

test('revive restores a fallen ally, heals it and protects it briefly', () => {
  const { b } = cast(4, 2, (b) => b.hit(b.units[5], b.units[3], 0, 1e6))
  const saved = b.units[3]
  assert.ok(saved.hp > 1)
  assert.deepEqual(has(saved), ['invulnerable'])
})

test('a shorter application never cuts a longer status off', () => {
  const b = new Battle(enter(fresh(), 0)!)
  const v = b.units[5]
  v.resist = 0
  b.apply(b.units[0], v, 'expose', 0)
  const { end } = v.effects.expose!
  b.apply(b.units[0], v, 'expose', 0, 1)
  assert.equal(v.effects.expose!.end, end)
})

test('every class skill combines at least two effects and content errors are rejected', () => {
  for (const job of J) for (const id of job.skills) assert.ok(S[id].effects.length > 1, S[id].name)
  const row = S[0]
  const { effects } = row
  try {
    for (const bad of [
      [],
      [{ kind: 'status', to: 'target' }],
      [{ kind: 'damage', to: 'target', status: 'stun' }],
      [{ kind: 'damage', to: 'target', seconds: 2 }],
      [{ kind: 'status', to: 'target', status: 'burn' }],
      [{ kind: 'damage', to: 'nobody' }],
    ]) {
      row.effects = bad as typeof effects
      assert.throws(() => validate(), JSON.stringify(bad))
    }
  } finally {
    row.effects = effects
  }
  validate()
})

test('replays recorded before multi-effect skills keep their original timeline', () => {
  const saved = JSON.parse(readFileSync('tests/fixtures/legacy-replays.json', 'utf8')) as {
    run: RecordInput
    hash: string
  }[]
  for (const { run, hash } of saved) {
    const b = simulate(structuredClone(run))
    const timeline = [
      b.events.map((e) => [e.type, e.from, e.to, e.n, e.tick, e.slot]),
      b.result,
      b.stars,
      b.tick,
      b.units.map((u) => [u.hp, u.mp, u.shield]),
    ]
    assert.equal(createHash('sha256').update(JSON.stringify(timeline)).digest('hex').slice(0, 16), hash)
    assert.notDeepEqual(simulate({ ...run, rules: currentRules }).events, b.events)
  }
})

test('saves mark old attempts with the first rules and preserve new ones', () => {
  const a = fresh()
  const run = enter(a, 0)!
  assert.equal(run.rules, currentRules)
  const { rules, ...old } = run
  a.records = [
    { run, win: false, stars: 0 },
    { run: old, win: false, stars: 0 },
  ]
  const [current, legacy] = parseSave(JSON.stringify(a)).records
  assert.equal(current.run.rules, rules)
  assert.equal(legacy.run.rules, 1)
})

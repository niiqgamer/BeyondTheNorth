import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, parseSave } from '../src/game/account'
import { Battle, enter } from '../src/game/battle'

function setup() {
  const run = enter(fresh(), 0, 0, 'campaign', 42)!
  run.ult = false
  const b = new Battle(run)
  const starts: number[][] = []
  b.hooks.on('onSkillStart', (e) => starts.push([e.tick, e.unitId, e.slot]))
  // Isolate the skill timers from formation entry and basic attacks.
  for (const u of b.units) {
    u.next = 0
    u.mp = 100
    for (const skill of [...u.skills, u.basic]) skill.cooldown_remaining = 100
  }
  function until(tick: number) {
    while (b.tick < tick && !b.result) b.step()
  }
  return { b, starts, until }
}

test('independent cooldowns stagger starts and break simultaneous ties by ID', () => {
  const { b, starts, until } = setup()
  const ready: number[] = []
  const off = b.hooks.on('onCooldownReady', (e) => ready.push(e.unitId))
  for (const id of [5, 2, 0]) {
    const u = b.units[id]
    u.skills[0].conditions = []
    u.skills[0].cooldown_remaining = id === 2 ? 2 : 4
  }
  until(4)
  off()
  assert.deepEqual(ready, [2, 0, 5])
  assert.deepEqual(starts, [
    [2, 2, 0],
    [4, 0, 0],
    [4, 5, 0],
  ])
  assert.equal(b.units[2].skills[0].cooldown_remaining, b.units[2].skills[0].cooldown - 2)
})

test('AI checks conditions before priority and falls back to eligible skills', () => {
  const { b, starts } = setup()
  const skills = b.units[0].skills
  for (const skill of skills) skill.cooldown_remaining = 0
  skills[0].conditions = ['injured']
  skills[0].priority = 20
  b.ult = true
  skills[2].priority = 10
  b.step()
  assert.deepEqual(starts, [[1, 0, 2]])
})

test('manual MC overrides priority, buffers through recovery and leaves ally AI running', () => {
  const { b, starts, until } = setup()
  const [mc, ally] = b.units
  b.command('auto')
  mc.skills[0].cooldown_remaining = mc.skills[1].cooldown_remaining = 0
  ally.skills[1].conditions = []
  ally.skills[1].cooldown_remaining = 13
  b.command('cast', 0, 1)
  until(11)
  assert.equal(mc.state, 'RECOVERING')
  assert.ok(b.canQueue(mc, 0))
  b.command('cast', 0, 0)
  until(15)
  assert.deepEqual(starts, [
    [1, 0, 1],
    [13, 1, 1],
    [15, 0, 0],
  ])
})

test('channel fires each frame once and rejects expired input without overlapping casts', () => {
  const { b, starts, until } = setup()
  b.auto = false
  const mc = b.units[0]
  const hits: number[] = []
  b.hooks.on('onHitFrame', (e) => hits.push(e.tick))
  Object.assign(mc.skills[1], { cooldown_remaining: 0, channel_time: 6, hit_frames: [8, 11, 14] })
  mc.skills[0].cooldown_remaining = 0
  b.command('cast', 0, 1)
  until(9)
  assert.equal(mc.state, 'CHANNELING')
  b.command('cast', 0, 0)
  until(23)
  assert.deepEqual(starts, [[1, 0, 1]])
  assert.deepEqual(hits, [9, 12, 15])
})

test('wave and wipe clear locks and discard buffered commands', () => {
  const { b, until } = setup()
  b.auto = false
  b.run.config = { wave: 'keep', wipe: 'reset' }
  const mc = b.units[0]
  mc.skills[0].cooldown_remaining = 0
  b.command('cast', 0, 0)
  b.step()
  for (const u of b.units.filter((u) => u.enemy)) b.hit(mc, u, 0, u.hp)
  b.command('cast', 0, 1)
  b.step()
  assert.equal(b.wave, 2)
  assert.equal(mc.pending, null)
  assert.ok(mc.skills[0].cooldown_remaining > 0)
  until(14)
  mc.skills[1].cooldown_remaining = 0
  b.command('cast', 0, 1)
  b.step()
  assert.equal(mc.state, 'CASTING')
  for (const u of b.units.slice(0, 5)) b.hit(b.units[5], u, 0, u.hp)
  b.step()
  assert.equal(b.result, 'loss')
  assert.ok(b.units.every((u) => !u.pending && u.skills.every((s) => !s.cooldown_remaining)))
})

test('manual input replaces only an interruptible attack and CC cancels the replacement', () => {
  const { b, starts, until } = setup()
  const mc = b.units[0]
  const states: string[] = []
  const hits: number[] = []
  b.hooks.on('onStateChange', (e) => {
    if (e.unitId === mc.id) states.push(e.to)
  })
  b.hooks.on('onHitFrame', (e) => hits.push(e.tick))
  b.auto = false
  mc.basic.cooldown_remaining = 0
  mc.skills[0].cooldown_remaining = mc.skills[1].cooldown_remaining = 0
  b.step()
  b.command('cast', 0, 1)
  b.step()
  b.command('cast', 0, 0)
  until(8)
  assert.deepEqual(starts, [
    [1, 0, -1],
    [2, 0, 1],
  ])
  mc.resist = 0
  b.apply(b.units[5], mc, 'stun', 0)
  until(12)
  assert.equal(states.at(-1), 'CC_LOCKED')
  assert.equal(mc.pending, null)
  assert.deepEqual(hits, [])
})

test('MC follows the party leader across formation changes and AUTO resumes on toggle', () => {
  const a = fresh()
  a.parties[a.preset].reverse()
  a.settings.auto = false
  const b = new Battle(enter(a, 0)!)
  assert.equal(b.mcId, 4)
  const mc = b.units[4]
  mc.next = 0
  mc.basic.cooldown_remaining = 30
  b.step()
  assert.equal(mc.state, 'IDLE')
  b.command('auto')
  b.step()
  assert.equal(mc.state, 'CASTING')
})

test('party and enemy slot names include one normal attack and three active skills', () => {
  const { b } = setup()
  for (const unit of b.units) {
    assert.deepEqual(
      [unit.basic, ...unit.skills].map(({ slot, slotName }) => [slot, slotName]),
      [
        [-1, 'Normal Attack'],
        [0, 'Basic Skill'],
        [1, 'Upper Skill'],
        [2, 'Signature Skill'],
      ],
    )
  }
})

test('legacy saves migrate both Upper ranks and replay commands exactly once', () => {
  const a = fresh()
  const run = enter(a, 0)!
  a.heroes[a.lead].skills = [1, 2, 4, 5]
  for (const u of run.team) u.levels = [1, 4, 2, 5]
  run.commands = [0, 1, 2, 3].map((slot) => ({ kind: 'cast', tick: slot + 1, who: 0, slot }))
  a.records.push({ run, win: false, stars: 0 })
  const migrated = parseSave(JSON.stringify(a))
  assert.deepEqual(migrated.heroes[a.lead].skills, [1, 4, 5])
  const replay = migrated.records[0].run
  assert.deepEqual(replay.team[0].levels, [1, 4, 5])
  assert.deepEqual(
    replay.commands.map((c) => c.slot),
    [0, 1, 1, 2],
  )
  assert.deepEqual(parseSave(JSON.stringify(migrated)).records, migrated.records)
})

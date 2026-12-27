import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { C, H, J, protagonists, companions, gear, maps, validate } from '../src/game/data'
import {
  parseSave,
  newPlayer,
  fresh,
  settle,
  swap,
  choose,
  grantXP,
  train,
  stats,
  equip,
  improve,
  claim,
  persist,
  load,
  storageKey,
  party,
  draw,
  dismantle,
  regenerate,
  idleLoot,
  collectIdle,
  unlock,
  suggest,
  owned,
  matches,
  makeItem,
} from '../src/game/account'
import { Battle, simulate, enter, snapshot } from '../src/game/battle'
import art from '../src/game/manifest.json'

test('content IDs, reference integrity and packaged assets', () => {
  validate()
  assert.equal(J.length, 7)
  assert.equal(H.length, 19)
  assert.equal(gear.length, 30)
  assert.equal(C.goods.length, 10)
  for (const path of JSON.stringify(art).match(/\/art\/[\w.]+/g)!)
    assert.ok(existsSync('public' + path), path)
})
test('same seed and commands replay the same timeline independent of batching', () => {
  const run = enter(fresh(), 0, 0, 'campaign', 865)!
  const b = new Battle(run)
  b.command('auto')
  b.command('focus', 6)
  b.command('cast', 0, 0)
  for (let i = 0; i < 41; i++) b.step()
  b.command('auto')
  while (!b.result) b.step()
  const replay = new Battle(structuredClone(run), true)
  while (!replay.result) for (let i = 0; i < 13; i++) replay.step()
  assert.deepEqual(replay.events, b.events)
  assert.deepEqual(replay.units, b.units)
  assert.equal(b.wave, 2)
  assert.equal(b.result, 'win')
  assert.ok(b.events.some((e) => e.type === 'swing' && e.from === 0 && e.slot === 0 && e.to === 6))
  assert.notDeepEqual(simulate({ ...run, seed: 2 }).events, b.events)
})
test('damage consumes shields, respects immunity and temporary effects expire', () => {
  const b = new Battle(enter(fresh(), 0)!)
  const [u, , , , , v] = b.units
  v.resist = 0
  v.shield = 60
  const hp = v.hp
  b.hit(u, v, 0, 100)
  assert.equal(v.hp, hp - 40)
  b.apply(u, v, 'invulnerable', 0)
  b.hit(u, v, 0, 100)
  assert.equal(v.hp, hp - 40)
  for (let i = 0; i < 5; i++) b.apply(u, v, 'poison', 3)
  assert.equal(v.effects.poison?.stacks, 3)
  for (let i = 0; i < 41; i++) b.step()
  assert.equal(v.effects.invulnerable, undefined)
})
test('unwinnable team loses, retreat gives no rewards, duplicate settlements ignored', () => {
  const a = fresh(),
    run = enter(a, 0)!
  const gold = a.gold
  for (const h of run.team) {
    h.hp = 1
    h.atk = 1
  }
  assert.equal(simulate(run).result, 'loss')
  assert.equal(settle(a, run, 0), undefined)
  const b = new Battle(enter(a, 0)!)
  b.command('quit')
  b.step()
  assert.equal(b.result, 'loss')
  assert.equal(settle(a, b.run, b.stars), undefined)
  assert.equal(a.gold, gold)
  assert.equal(settle(a, b.run, 3), undefined)
})
test('stamina, first clear, inventory, quests and repeat rewards', () => {
  const a = fresh()
  assert.equal(enter(a, 1), undefined)
  const run = enter(a, 0)!,
    n = a.items.length
  assert.equal(a.energy, C.maxEnergy - maps[0].cost)
  const b = simulate(run),
    reward = settle(a, run, b.stars)!
  assert.ok(reward.first && reward.item)
  assert.equal(a.items.length, n + 1)
  assert.equal(settle(a, run, b.stars), undefined)
  assert.equal(a.items.length, n + 1)
  assert.ok(unlock(a, 0, 1))
  assert.ok(unlock(a, 1, 0))
  const second = enter(a, 0)!
  assert.ok(settle(a, second, simulate(second).stars)!.crystal < reward.crystal)
  assert.equal(claim(a, 1), false)
  const third = enter(a, 0)!
  settle(a, third, 3)
  assert.ok(claim(a, 1))
  assert.equal(claim(a, 1), false)
  a.energy = 0
  a.regen = Date.now()
  assert.equal(enter(a, 0), undefined)
  regenerate(a, a.regen + C.regenSeconds * 2500)
  assert.equal(a.energy, 2)
})
test('all classes share inventory and keep levels, party presets and synergies', () => {
  const a = fresh()
  for (const id of protagonists) {
    assert.ok(choose(a, id, H[id].name))
    assert.ok(train(a, id, 'level'))
    suggest(a)
    assert.equal(new Set(party(a)).size, 5)
    assert.ok(party(a).includes(id))
    assert.ok(snapshot(a).every((h) => h.hp > 0))
  }
  choose(a, 0, 'Iris')
  assert.equal(a.heroes[0].level, 2)
  swap(a, 0, 0)
  const slot = party(a).indexOf(0),
    def = snapshot(a)[slot].def
  const sub = owned(a).find((x) => !party(a).includes(x))!
  assert.ok(!swap(a, slot, sub))
  swap(a, 4, 0)
  assert.ok(snapshot(a)[4].def < def)
  assert.equal(a.parties[1][0], 0)
})
test('gear restrictions, swapping, refinement, protections and costs', () => {
  const a = fresh(),
    [i] = a.items,
    before = stats(a, 0)
  assert.ok(!equip(a, 6, i))
  assert.ok(equip(a, 0, i))
  const after = stats(a, 0)
  assert.ok(after.atk > before.atk)
  assert.ok(improve(a, i, 'refine'))
  assert.ok(stats(a, 0).atk > after.atk)
  assert.ok(!dismantle(a, [i.uid]))
  equip(a, 0, i)
  i.lock = true
  assert.ok(!dismantle(a, [i.uid]))
  i.lock = false
  assert.ok(dismantle(a, [i.uid]))
  const gold = a.gold
  a.bag[0] = 0
  assert.ok(!train(a, 0, 'level'))
  assert.equal(a.gold, gold)
  assert.ok(!train(a, 0, 'ascend'))
  grantXP(a, a.heroes[0], 100000)
  assert.equal(a.heroes[0].level, 10)
  assert.ok(train(a, 0, 'ascend'))
})
test('equipment previews include set completion and breaking an existing pair', () => {
  const a = fresh()
  const first = makeItem(a, 19, 1)
  const second = makeItem(a, 20, 1)
  const replacement = makeItem(a, 26, 1)
  const extra = makeItem(a, 25, 1)
  const base = stats(a, 0)
  assert.ok(equip(a, 0, first))
  const preview = stats(a, 0, second)
  assert.equal(preview.crit, base.crit + 0.07)
  assert.equal(stats(a, 0).crit, base.crit)
  assert.ok(equip(a, 0, second))
  assert.deepEqual(stats(a, 0), preview)
  assert.ok(equip(a, 0, extra))
  const swapPreview = stats(a, 0, replacement)
  assert.equal(swapPreview.crit, base.crit)
  assert.equal(swapPreview.sustain, 0.07)
  assert.ok(equip(a, 0, replacement))
  assert.deepEqual(stats(a, 0), swapPreview)
  assert.equal(snapshot(a).find((u) => u.art === 0)!.sustain, 0.07)
})

test('summon milestones, duplicates, save round trip and migration', () => {
  const a = fresh(),
    r = draw(a, 0, 10, () => 0)
  assert.equal(r[9].id, C.banners[0].featured)
  assert.equal(a.fragments[6], 9 * C.duplicates)
  assert.deepEqual(draw(a, 0, 10), [])
  assert.equal(a.pulls[0], 10)
  a.preset = 1
  swap(a, 1, 11)
  train(a, 0, 'level')
  claim(a, 0)
  equip(a, 0, a.items[0])
  const run = enter(a, 0)!
  settle(a, run, 3)
  const store = new Map<string, string>()
  const db = {
    setItem: (k: string, v: string) => store.set(k, v),
    getItem: (k: string) => store.get(k),
  } as unknown as Storage
  persist(db, a, 'test')
  assert.deepEqual(load(db), a)
  store.set(storageKey, JSON.stringify({ ...a, version: 1, settings: { th: true } }))
  const restored = load(db)
  assert.ok(restored.settings.th)
  assert.equal(restored.settings.speed, 1)
  assert.equal(restored.version, 2)
})
test('trained starter party completes ten stages including both bosses', () => {
  const a = fresh()
  for (const i of party(a)) {
    for (let n = 0; n < 2; n++) train(a, i, 'level')
    a.heroes[i].path = 1
    const weapon = a.items.find((it) => it.owner < 0 && gear[it.base].slot === 0 && matches(i, it))
    if (weapon) {
      equip(a, i, weapon)
      improve(a, weapon, 'refine')
    }
  }
  for (const stage of maps) {
    if (stage.id === 9) {
      for (const i of party(a)) {
        train(a, i, 'level')
        train(a, i, 'skill', 3)
        train(a, i, 'skill', 0)
        train(a, i, 'ascend')
      }
    }
    const run = enter(a, stage.id, 0, 'campaign', 222)!,
      b = simulate(run)
    assert.equal(b.result, 'win', stage.name)
    settle(a, run, b.stars)
    for (const id of party(a)) train(a, id, 'enhance')
  }
  assert.ok(a.stars[0].every((x) => x > 0))
})
test('tower continues to the correct floor, holds on loss, cycles and charges its cost', () => {
  const a = fresh()
  for (let i = 0; i <= maps.length; i++) {
    const before = a.energy
    const run = enter(a, 0, 0, 'tower')!
    assert.equal(run.stage, i % maps.length)
    assert.equal(before - a.energy, maps[run.stage].cost)
    assert.equal(run.scale, 1 + i * 0.23)
    if (i === 2) {
      settle(a, run, 0)
      assert.equal(a.tower, i)
      const retry = enter(a, 0, 0, 'tower')!
      assert.equal(retry.stage, i)
      settle(a, retry, 2)
    } else settle(a, run, 3)
    assert.equal(a.tower, i + 1)
  }
  assert.ok(a.stars[0].every((x) => x === 0))
})
test('backup rejects broken references, duplicate gear and impossible parties', () => {
  const a = fresh()
  for (const broken of [
    { gold: -1 },
    { parties: [[0, 0, 0, 0, 0]] },
    { items: [a.items[0], a.items[0]] },
    { items: [{ ...a.items[0], owner: 17 }] },
    { version: 5 },
    { heroes: {} },
  ]) {
    assert.throws(() => parseSave(JSON.stringify({ ...a, ...broken })))
  }
  assert.deepEqual(parseSave(JSON.stringify(a)).items, a.items)
})
test('profile names, locks and dye survive save and load', () => {
  const a = fresh()
  choose(a, 3, 'จันทร์')
  a.dyes[3] = 19
  a.heroes[3].lock = true
  const staff = a.items.find((i) => gear[i.base].icon === 9)!
  assert.equal(equip(a, 3, staff), false)
  choose(a, 0, 'Caelan')
  const saved = parseSave(JSON.stringify(a))
  assert.equal(saved.names[3], 'จันทร์')
  assert.equal(saved.dyes[3], 19)
  assert.ok(saved.heroes[3].lock)
})

test('each starting profile leads all presets, saves and controls the campaign MC', () => {
  assert.deepEqual(
    protagonists.map((id) => J[H[id].job].name),
    ['Warrior', 'Ranger', 'Rogue', 'Mage', 'Incanter', 'Priest', 'Paladin'],
  )
  for (const id of protagonists) {
    const a = newPlayer()
    assert.ok(a.choosing)
    assert.ok(choose(a, id, 'North'))
    const restored = parseSave(JSON.stringify(a))
    assert.ok(!restored.choosing)
    assert.equal(restored.lead, id)
    assert.ok(restored.parties.every((p) => p.includes(id)))
    assert.ok(!companions.some((c) => c.id === id))
    const run = enter(restored, 0)!
    const mc = run.team[run.mcId!]
    assert.equal(mc.art, id)
    assert.equal(mc.name, 'North')
    assert.equal(mc.job, H[id].job)
    assert.equal(simulate(run).result, 'win')
  }
})

test('idle treasure grows with time, stops at the limit and pays once', () => {
  const now = Date.now()
  const a = fresh(now)
  assert.equal(idleLoot(a, now).gold, 0)
  assert.equal(collectIdle(a, now), false)
  const hour = 3600000
  const amounts = [1, 5, C.idle.hours].map((h) => idleLoot(a, now + h * hour).gold)
  assert.ok(amounts[0] > 0 && amounts[0] < amounts[1] && amounts[1] < amounts[2])
  assert.deepEqual(idleLoot(a, now + 90 * hour), idleLoot(a, now + C.idle.hours * hour))
  // Clearing later stages raises the rate.
  const veteran = fresh(now)
  veteran.stars[0].fill(3)
  assert.ok(idleLoot(veteran, now + hour).gold > amounts[0])
  const { gold, crystal, bag } = structuredClone(a)
  const loot = idleLoot(a, now + 5 * hour)
  assert.ok(collectIdle(a, now + 5 * hour))
  assert.equal(a.gold, gold + loot.gold)
  assert.equal(a.crystal, crystal + loot.crystal)
  for (const [item, n] of loot.goods) assert.equal(a.bag[item], bag[item] + n)
  assert.equal(collectIdle(a, now + 5 * hour), false)
  assert.equal(parseSave(JSON.stringify({ ...a, idle: now })).idle, now)
  // Older saves start empty, and a clock that ran ahead cannot lock the treasure.
  const { idle, ...older } = a
  assert.ok(parseSave(JSON.stringify(older)).idle >= now)
  assert.ok(idle <= now + 5 * hour)
  regenerate(a, now)
  assert.equal(a.idle, now)
})

test('pre-Rogue saves keep progress and can switch to Rogue and back', () => {
  const old = fresh()
  old.fragments.pop()
  old.fragments[17] = 21
  const a = parseSave(JSON.stringify(old))
  assert.equal(a.fragments[17], 21)
  assert.equal(a.fragments[18], 0)
  assert.ok(choose(a, 18, 'Silas'))
  assert.ok(choose(a, 0, 'Caelan'))
  assert.ok(!owned(a).includes(18))
  assert.ok(!swap(a, 1, 18))
})

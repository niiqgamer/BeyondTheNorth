import { C, E, J, H, currentRules, fx, maps, random, skillRules } from './data'
import { party, stats, unlock, regenerate, type Save } from './account'

import {
  CombatEmitter,
  signatureSlot,
  fps,
  makeSkill,
  selectSkill,
  type Cast,
  type Skill,
  type SkillEffect,
  type SkillRow,
  type UnitState,
  type CombatConfig,
  type ControlMode,
} from './combat'
export { fps }
const bufferTicks = Math.round(0.2 * fps)
export type Mode = 'campaign' | 'gold' | 'ore' | 'tower'
export type Command = {
  tick: number
  kind: 'cast' | 'focus' | 'auto' | 'ult' | 'quit'
  who: number
  slot?: number
}
export type RecordInput = {
  rules?: number
  mcId?: number
  config?: CombatConfig
  seed: number
  id: number
  stage: number
  diff: number
  mode: Mode
  team: ReturnType<typeof snapshot>
  auto: boolean
  ult: boolean
  commands: Command[]
  scale: number
}
type Status = keyof typeof fx
export type Unit = ReturnType<typeof entity>
export type Action = {
  type: 'swing' | 'hit' | 'heal' | 'crit' | 'miss' | 'absorb' | 'dot' | 'immune' | 'wave' | 'revive'
  from: number
  to: number
  n: number
  tick: number
  slot: number
}
export function skillRatio(power: number, rank: number, awakenedUltimate: boolean) {
  return power * (1 + rank * 0.13 + (awakenedUltimate ? 0.45 : 0))
}
export function snapshot(a: Save) {
  const ids = party(a)
  return ids.map((id, slot) => {
    const h = a.heroes[id],
      { job, element, faction, name, bond } = H[id],
      v = stats(a, id)
    const combo =
      1 +
      (ids.includes(bond) ? 0.04 : 0) +
      (ids.filter((i) => H[i].faction === faction).length > 1 ? 0.04 : 0)
    return {
      ...v,
      atk: Math.round(v.atk * combo * (slot > 2 ? C.backAttack : 1)),
      def: Math.round(v.def * (slot < 2 ? C.frontDefense : 1)),
      hp: Math.round(v.hp * (ids.some((i) => i !== id && H[i].element === element) ? 1.06 : 1)),
      crit: v.crit + (new Set(ids.map((i) => H[i].job)).size === 5 ? 0.05 : 0),
      name: id === a.lead ? a.name : name,
      art: id,
      dye: a.dyes[id] ?? 0,
      job,
      element,
      level: h.level,
      levels: h.skills.slice(),
      boss: false,
      awake: h.awake,
    }
  })
}
export const towerStage = (a: Save) => a.tower % maps.length
export function enter(
  a: Save,
  stage: number,
  diff = 0,
  mode: Mode = 'campaign',
  seed = Math.floor(Math.random() * 2 ** 32),
): RecordInput | undefined {
  regenerate(a)
  if (mode === 'tower') stage = towerStage(a)
  const s = maps[stage]
  if (
    !s ||
    (mode === 'campaign' && !unlock(a, diff, stage)) ||
    a.energy < s.cost ||
    party(a).includes(a.expedition?.id ?? -1)
  )
    return
  a.energy -= s.cost
  return {
    rules: currentRules,
    mcId: party(a).indexOf(a.lead),
    seed,
    id: ++a.battle,
    stage,
    diff,
    mode,
    team: snapshot(a),
    auto: a.settings.auto,
    ult: a.settings.ult,
    commands: [],
    scale: mode === 'tower' ? 1 + a.tower * 0.23 : s.scale * C.difficulty[diff],
  }
}
function entity(base: ReturnType<typeof snapshot>[number], id: number, slot: number, rows: SkillRow[]) {
  const magic = base.job >= 3 && base.job <= 5,
    trait = J[base.job].trait
  return {
    ...base,
    crit: base.crit + (trait.critical ?? 0),
    id,
    slot,
    max: base.hp,
    mp: 24,
    shield: 0,
    enemy: id >= 5,
    skills: J[base.job].skills.map((id, slot) => makeSkill(slot, rows[id].cd, rows[id])),
    basic: makeSkill(-1, J[base.job].interval),
    target: -1,
    threat: 0,
    patk: base.atk * (magic ? 0.64 : 1),
    matk: base.atk * (magic ? 1 + (trait.magic ?? 0) : 0.64),
    mdef: Math.round(base.def * (magic ? 1.22 : 0.89)),
    accuracy: 1,
    evasion: C.evasion,
    resist: base.boss ? 0.5 : 0.07,
    healing: 1 + (trait.heal ?? 0),
    penetration: trait.penetration ?? 0,
    interval: J[base.job].interval,
    critical: C.critical,
    next: 6 + slot * 4 + (id >= 5 ? 9 : 0),
    phase: 1,
    effects: {} as Partial<
      Record<Status, { end: number; stacks: number; source: number; power: number }>
    >,
    state: 'IDLE' as UnitState,
    until: 0,
    pending: null as Cast | null,
  }
}
const basicEffects: SkillEffect[] = [{ kind: 'damage', to: 'target' }]
const alive = (u: Unit) => u.hp > 0
const weakest = (a: Unit[]) => a.slice().sort((x, y) => x.hp / x.max - y.hp / y.max)[0]
const locked = (u: Unit) => !!(u.effects.freeze || u.effects.sleep || u.effects.fear || u.effects.stun)
export class Battle {
  readonly hooks = new CombatEmitter()
  readonly mcId: number
  private readonly rows: SkillRow[]
  get mcMode(): ControlMode {
    return this.auto ? 'AUTO' : 'MANUAL'
  }
  private input?: { slot: number; expires: number }
  tick = 0
  wave = 0
  result: 'win' | 'loss' | null = null
  stars = 0
  focus = -1
  ally = -1
  auto: boolean
  ult: boolean
  rng: () => number
  units: Unit[]
  events: Action[] = []
  log: string[] = []
  cursor = 0
  pauseUntil = 0
  metrics = { damage: 0, taken: 0, heal: 0, casts: 0, status: 0 }
  constructor(
    public run: RecordInput,
    public replay = false,
    public debug = false,
    private waves = maps[run.stage].waves,
  ) {
    this.rng = random(run.seed)
    this.mcId = run.mcId ?? 0
    this.auto = run.auto
    this.ult = run.ult
    this.rows = skillRules(run.rules)
    this.units = run.team.map((u, i) => entity(u, i, i, this.rows))
    this.spawn()
  }
  skillRow(u: Unit, slot: number) {
    return this.rows[J[u.job].skills[slot]]
  }
  trace(s: string) {
    if (this.debug) this.log.push(this.tick + ' ' + s)
  }
  private transition(u: Unit, to: UnitState) {
    const from = u.state
    if (from === to) return
    u.state = to
    this.hooks.emit('onStateChange', { tick: this.tick, unitId: u.id, from, to })
  }
  private clearActions(reset = false) {
    this.input = undefined
    for (const u of this.units) {
      u.pending = null
      u.until = u.next = 0
      u.target = -1
      if (reset) for (const skill of [...u.skills, u.basic]) skill.cooldown_remaining = 0
      this.transition(u, alive(u) ? 'IDLE' : 'DEAD')
    }
  }
  private finish(result: 'win' | 'loss') {
    this.result = result
    this.clearActions(result === 'loss' && this.run.config?.wipe === 'reset')
  }
  spawn() {
    this.clearActions(this.run.config?.wave === 'reset')
    const wave = this.waves[this.wave++],
      m = this.run.scale
    this.units = this.units.filter((u) => !u.enemy)
    for (const u of this.units) {
      for (const k of Object.keys(u.effects) as Status[])
        if (u.effects[k]!.source >= 5) delete u.effects[k]
      u.next = this.tick + 7 + u.slot * 3
    }
    wave.forEach((id, i) => {
      const e = E[id],
        u = entity(
          {
            ...e,
            hp: Math.round(e.hp * m),
            atk: Math.round(e.atk * m),
            def: Math.round(e.def * Math.sqrt(m)),
            crit: 0.08,
            sustain: 0,
            dye: 0,
            level: 0,
            levels: [0, 0, 0],
            awake: false,
          },
          5 + i,
          i,
          this.rows,
        )
      u.next += this.tick
      u.mp = 12
      this.units.push(u)
    })
    for (const u of this.units) if (alive(u)) this.transition(u, 'MOVING')
    this.focus = -1
    this.events.push({ type: 'wave', tick: this.tick, from: 0, to: 0, n: this.wave, slot: 0 })
    this.trace('wave ' + this.wave)
  }
  command(kind: Command['kind'], who = this.mcId, slot?: number) {
    if (!this.replay && !this.result) this.run.commands.push({ tick: this.tick + 1, kind, who, slot })
  }
  private available(u: Unit, skill: Skill) {
    return (
      alive(u) &&
      !locked(u) &&
      !skill.cooldown_remaining &&
      (skill.slot < 0 || (!u.effects.silence && u.mp >= this.skillRow(u, skill.slot).mana))
    )
  }
  ready(u: Unit, slot: number) {
    const skill = u.skills[slot]
    return (
      !!skill &&
      !this.result &&
      this.tick >= this.pauseUntil &&
      this.available(u, skill) &&
      u.until <= this.tick &&
      (!u.pending || (u.pending.skill.interruptible && u.pending.skill !== skill))
    )
  }
  canQueue(u: Unit, slot: number) {
    return (
      u.id === this.mcId &&
      alive(u) &&
      !this.result &&
      this.tick >= this.pauseUntil &&
      u.skills[slot]?.cooldown_remaining <= bufferTicks &&
      u.mp >= this.skillRow(u, slot).mana &&
      (this.ready(u, slot) ||
        (u.pending
          ? u.pending.started +
            u.pending.skill.cast_time +
            u.pending.skill.channel_time +
            u.pending.skill.recovery_time
          : u.until) <=
          this.tick + bufferTicks)
    )
  }
  private choose(u: Unit) {
    const manual = u.id === this.mcId && this.mcMode === 'MANUAL'
    const canUlt = u.id !== this.mcId || this.ult
    return selectSkill([...u.skills, u.basic], (skill) => {
      if (!this.available(u, skill) || (manual && skill.slot >= 0)) return false
      if (u.pending && (!u.pending.skill.interruptible || skill.priority <= u.pending.skill.priority))
        return false
      return skill.conditions.every((condition) => {
        switch (condition) {
          case 'ultimate':
            return canUlt
          case 'reserveMana':
            return !canUlt || u.skills[signatureSlot].cooldown_remaining > 0 || u.mp < 42
          case 'injured':
            return this.units.some((v) => v.enemy === u.enemy && alive(v) && v.hp < v.max * 0.78)
        }
      })
    })
  }
  select(u: Unit, policy: Skill['target_policy']) {
    const friends = this.units.filter((v) => v.enemy === u.enemy),
      foes = this.units.filter((v) => v.enemy !== u.enemy && alive(v))
    if (policy === 'self') return u
    if (policy === 'revive' && friends.some((v) => !alive(v))) return friends.find((v) => !alive(v))
    if (policy === 'weakest' || policy === 'revive') {
      return (
        friends.find((v) => !u.enemy && v.id === this.ally && alive(v)) ?? weakest(friends.filter(alive))
      )
    }
    if (u.effects.confusion) return weakest(friends.filter(alive))
    if (policy === 'back') return foes.at(-1)
    return (
      foes.find((v) => v.effects.taunt) ??
      foes.find((v) => !u.enemy && v.id === this.focus) ??
      foes.sort(
        (a, b) =>
          Number(a.slot > 1) + Number(a.slot > 2) - Number(b.slot > 1) - Number(b.slot > 2) ||
          a.hp / a.max - b.hp / b.max ||
          b.threat - a.threat,
      )[0]
    )
  }
  emit(type: Action['type'], u: Unit, v: Unit, n = 0, slot = -1) {
    this.events.push({ type, from: u.id, to: v.id, n: Math.round(n), tick: this.tick, slot })
    this.trace(u.name + ' ' + type + ' ' + v.name + ' ' + n + ' HP ' + v.hp)
  }
  apply(u: Unit, v: Unit, k: Status, power: number, seconds = fx[k].duration) {
    const f = fx[k]
    if (!f.positive && (v.effects.immunity || this.rng() < v.resist)) {
      this.emit('immune', u, v)
      return
    }
    v.effects[k] = {
      source: u.id,
      power,
      stacks: Math.min(f.stacks, 1 + (v.effects[k]?.stacks || 0)),
      // A shorter application never cuts an existing one off.
      end: Math.max(v.effects[k]?.end ?? 0, this.tick + seconds * fps),
    }
    if (locked(v) && alive(v)) {
      v.pending = null
      this.transition(v, 'CC_LOCKED')
    }
    if (!u.enemy) this.metrics.status++
    this.trace(v.name + ' +' + k)
  }
  heal(u: Unit, v: Unit, n: number) {
    if (!alive(v)) return
    const amount = Math.min(v.max - v.hp, Math.round(n * u.healing))
    if (amount > 0) {
      v.hp += amount
      this.emit('heal', u, v, amount)
      if (!u.enemy) this.metrics.heal += amount
    }
  }
  hit(u: Unit, v: Unit, ratio: number, dot = 0) {
    if (!alive(v)) return
    if (v.effects.invulnerable) {
      this.emit('immune', u, v)
      return
    }
    if (!dot && this.rng() > u.accuracy - v.evasion - (u.effects.blind ? 0.35 : 0)) {
      this.emit('miss', u, v)
      return
    }
    const magic = u.job >= 3 && u.job <= 5,
      k = C.defenseK,
      def = (magic ? v.mdef : v.def) * (1 - u.penetration)
    const element = C.beats[u.element] === v.element ? C.advantage : 1
    const crit = !dot && this.rng() < u.crit
    const raw = (magic ? u.matk : u.patk) * ratio
    const mod =
      (v.effects.expose ? 1.32 : 1) * (u.phase === 2 ? 1.4 : 1) * (1 - (J[v.job].trait.reduction ?? 0))
    let n = Math.round(dot || ((raw * k) / (k + def)) * element * (crit ? u.critical : 1) * mod)
    const absorbed = Math.min(v.shield, n)
    this.trace(
      'raw=' +
        raw +
        ' def=' +
        def +
        ' element=' +
        element +
        ' crit=' +
        crit +
        ' mod=' +
        mod +
        ' shield=' +
        absorbed +
        ' total=' +
        n,
    )
    if (absorbed) {
      v.shield -= absorbed
      n -= absorbed
      this.emit('absorb', u, v, absorbed)
    }
    n = Math.min(n, v.hp)
    v.hp -= n
    u.threat += n
    if (n) this.emit(dot ? 'dot' : crit ? 'crit' : 'hit', u, v, n)
    if (!u.enemy) this.metrics.damage += n
    else this.metrics.taken += n
    if (!dot && u.sustain) this.heal(u, u, n * u.sustain)
    if (!alive(v)) {
      v.pending = null
      if (v.id === this.mcId) this.input = undefined
      this.transition(v, 'DEAD')
      v.effects = {}
      this.trace('death ' + v.name)
    }
    if (v.boss && v.phase === 1 && v.hp < v.max * 0.5 && alive(v)) {
      v.phase = 2
      this.apply(v, v, 'taunt', 0)
      this.apply(v, v, 'expose', 0)
      v.mp = 100
    }
  }
  private start(u: Unit, skill: Skill) {
    const { slot } = skill
    const target = this.select(u, skill.target_policy)
    if (!target) return false
    u.next = 0
    if (slot >= 0) {
      u.mp -= this.skillRow(u, slot).mana
      if (!u.enemy) this.metrics.casts++
    }
    skill.cooldown_remaining = Math.round(skill.cooldown * (slot < 0 && u.effects.slow ? 1.6 : 1))
    u.pending = { skill, target: target.id, started: this.tick }
    u.target = target.id
    this.transition(u, 'CASTING')
    this.hooks.emit('onSkillStart', { tick: this.tick, unitId: u.id, targetId: target.id, slot })
    this.emit('swing', u, target, skill.hit_frames[0], slot)
    this.advanceCast(u, u.pending)
    return true
  }
  private advanceCast(u: Unit, cast: Cast) {
    const elapsed = this.tick - cast.started
    const skill = cast.skill
    if (elapsed >= skill.cast_time && skill.channel_time) this.transition(u, 'CHANNELING')
    if (skill.hit_frames.includes(elapsed)) this.strike(u, cast)
    if (u.pending !== cast || elapsed < skill.cast_time + skill.channel_time) return
    u.pending = null
    u.until = this.tick + skill.recovery_time
    this.transition(u, skill.recovery_time ? 'RECOVERING' : 'IDLE')
  }
  private strike(u: Unit, p: Cast) {
    const { slot, target_policy } = p.skill
    const row = slot < 0 ? undefined : this.skillRow(u, slot)
    let v = this.units[p.target]
    if (!v || (!alive(v) && target_policy !== 'revive')) v = this.select(u, target_policy)!
    if (!v) return
    this.hooks.emit('onHitFrame', {
      tick: this.tick,
      unitId: u.id,
      targetId: v.id,
      slot,
      offset: this.tick - p.started,
    })
    if (!row) u.mp = Math.min(100, u.mp + 18)
    const ratio = row ? skillRatio(row.power, u.levels[slot], u.awake && slot === signatureSlot) : 1
    const friends = this.units.filter((w) => u.enemy === w.enemy && alive(w))
    for (const effect of row?.effects ?? basicEffects) {
      const targets =
        effect.to === 'self'
          ? [u]
          : effect.to === 'allies'
            ? friends
            : effect.to === 'foes'
              ? this.units.filter((w) => w.enemy !== u.enemy && alive(w))
              : [v]
      for (const w of targets) {
        if (effect.kind === 'revive') {
          if (alive(w)) continue
          w.hp = 1
          this.transition(w, 'RECOVERING')
          w.until = this.tick + 10
          this.emit('revive', u, w)
          friends.push(w)
        } else if (alive(w)) this.resolve(u, w, effect, ratio)
      }
    }
  }
  private resolve(u: Unit, v: Unit, effect: SkillEffect, ratio: number) {
    const share = effect.ratio ?? 1
    const amount = Math.round(u.atk * ratio) * share
    switch (effect.kind) {
      case 'damage':
        this.hit(u, v, ratio * share)
        break
      case 'heal':
        this.heal(u, v, amount)
        break
      case 'shield': {
        const shield = Math.round(amount)
        v.shield = Math.min(v.max, v.shield + shield)
        this.emit('absorb', u, v, shield)
        break
      }
      case 'dispel':
        // Allies lose harmful statuses and enemies lose helpful ones.
        for (const name of Object.keys(v.effects) as Status[])
          if (fx[name].positive === (u.enemy !== v.enemy)) delete v.effects[name]
        break
      case 'status':
        this.apply(
          u,
          v,
          effect.status as Status,
          effect.flat ? u.atk * effect.flat : amount,
          effect.seconds,
        )
    }
  }
  step() {
    if (this.result) return
    this.tick++
    while (this.run.commands[this.cursor]?.tick === this.tick) {
      const c = this.run.commands[this.cursor++]
      if (c.kind === 'focus') {
        if (c.who >= 5) this.focus = this.focus === c.who ? -1 : c.who
        else this.ally = this.ally === c.who ? -1 : c.who
      }
      if (
        c.kind === 'cast' &&
        c.who === this.mcId &&
        this.tick >= this.pauseUntil &&
        c.slot !== undefined &&
        this.units[c.who].skills[c.slot] &&
        alive(this.units[c.who])
      ) {
        this.input = { slot: c.slot, expires: this.tick + bufferTicks - 1 }
      }
      if (c.kind === 'auto') this.auto = !this.auto
      if (c.kind === 'ult') this.ult = !this.ult
      if (c.kind === 'quit') {
        this.finish('loss')
        return
      }
    }
    // Party slots 0..4 followed by enemy slots 5+ are always in ascending ID order.
    for (const u of this.units) {
      for (const skill of [...u.skills, u.basic]) {
        if (skill.cooldown_remaining > 0 && --skill.cooldown_remaining === 0)
          this.hooks.emit('onCooldownReady', { tick: this.tick, unitId: u.id, slot: skill.slot })
      }
    }
    if (this.pauseUntil > this.tick) return
    for (const u of this.units.filter(alive)) {
      if (!alive(u)) continue
      if (this.tick % fps === 0) u.mp = Math.min(100, u.mp + 6 + (J[u.job].trait.mana ?? 0))
      for (const k of Object.keys(u.effects) as Status[]) {
        const e = u.effects[k]
        if (!e) continue
        if (fx[k].periodic && this.tick % fps === 0) {
          if (k === 'summon') {
            const t = this.select(u, 'foe')
            if (t) this.hit(u, t, 0, e.power)
          } else if (k === 'regen') this.heal(u, u, e.power)
          else this.hit(this.units[e.source], u, 0, e.power * e.stacks)
        }
        if (e.end <= this.tick) {
          delete u.effects[k]
          this.trace(u.name + ' -' + k)
        }
      }
      if (!alive(u)) continue
      if (locked(u)) continue
      // Resolve player input before an interruptible basic reaches its hit frame.
      if (u.id === this.mcId && this.input) {
        const { slot, expires } = this.input
        if (this.tick > expires) this.input = undefined
        else if (this.ready(u, slot) && this.start(u, u.skills[slot])) {
          this.input = undefined
          continue
        }
      }
      if (u.pending) this.advanceCast(u, u.pending)
      if (!alive(u) || locked(u)) continue
      if (!u.pending) {
        if (u.until > this.tick) {
          this.transition(u, 'RECOVERING')
          continue
        }
        this.transition(u, u.next > this.tick ? 'MOVING' : 'IDLE')
      }
      if (u.next > this.tick || (u.pending && !u.pending.skill.interruptible)) continue
      const skill = this.choose(u)
      if (skill) this.start(u, skill)
    }
    const survivors = this.units.filter((u) => !u.enemy && alive(u))
    if (!survivors.length || this.tick >= fps * C.limit) this.finish('loss')
    else if (!this.units.some((u) => u.enemy && alive(u))) {
      if (this.wave === this.waves.length) {
        this.finish('win')
        this.stars = 1 + Number(survivors.length === 5) + Number(this.tick < fps * 60)
      } else {
        this.spawn()
        this.pauseUntil = this.tick + 12
      }
    }
  }
}
export function simulate(run: RecordInput) {
  const b = new Battle(run, true)
  while (!b.result) b.step()
  return b
}

import { C, E, J, H, S, fx, maps, random } from './data'
import { party, stats, unlock, regenerate, type Save } from './account'

export const fps = 20
export type Mode = 'campaign' | 'gold' | 'ore' | 'tower'
export type Command = {
  tick: number
  kind: 'cast' | 'focus' | 'auto' | 'ult' | 'quit'
  who: number
  slot?: number
}
export type RecordInput = {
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
function entity(base: ReturnType<typeof snapshot>[number], id: number, slot: number) {
  const magic = base.job >= 3,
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
    cd: [0, 0, 0, 0],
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
    state: 'idle',
    until: 0,
    pending: null as null | { at: number; slot: number; target: number },
  }
}
const alive = (u: Unit) => u.hp > 0
const weakest = (a: Unit[]) => a.slice().sort((x, y) => x.hp / x.max - y.hp / y.max)[0]
export class Battle {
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
    this.auto = run.auto
    this.ult = run.ult
    this.units = run.team.map((u, i) => entity(u, i, i))
    this.spawn()
  }
  trace(s: string) {
    if (this.debug) this.log.push(this.tick + ' ' + s)
  }
  spawn() {
    const wave = this.waves[this.wave++],
      m = this.run.scale
    this.units = this.units.filter((u) => !u.enemy)
    for (const u of this.units) {
      for (const k of Object.keys(u.effects) as Status[])
        if (u.effects[k]!.source >= 5) delete u.effects[k]
      u.pending = null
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
            levels: [0, 0, 0, 0],
            awake: false,
          },
          5 + i,
          i,
        )
      u.next += this.tick
      u.mp = 12
      this.units.push(u)
    })
    this.focus = -1
    this.events.push({ type: 'wave', tick: this.tick, from: 0, to: 0, n: this.wave, slot: 0 })
    this.trace('wave ' + this.wave)
  }
  command(kind: Command['kind'], who = 0, slot?: number) {
    if (!this.replay && !this.result) this.run.commands.push({ tick: this.tick + 1, kind, who, slot })
  }
  ready(u: Unit, slot: number) {
    const s = S[J[u.job].skills[slot]]
    return (
      alive(u) &&
      !u.pending &&
      !u.effects.stun &&
      !u.effects.freeze &&
      !u.effects.sleep &&
      !u.effects.fear &&
      !u.effects.silence &&
      u.mp >= s.mana &&
      u.cd[slot] <= this.tick
    )
  }
  select(u: Unit, effect: string) {
    const friends = this.units.filter((v) => v.enemy === u.enemy),
      foes = this.units.filter((v) => v.enemy !== u.enemy && alive(v))
    if (effect === 'revive' && friends.some((v) => !alive(v))) return friends.find((v) => !alive(v))
    if (['shield', 'heal', 'revive', 'cleanse', 'ward', 'summon'].includes(effect)) {
      if (effect === 'summon') return u
      return (
        friends.find((v) => !u.enemy && v.id === this.ally && alive(v)) ?? weakest(friends.filter(alive))
      )
    }
    if (u.effects.confusion) return weakest(friends.filter(alive))
    if (effect === 'snipe') return foes.at(-1)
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
  apply(u: Unit, v: Unit, k: Status, power: number) {
    const f = fx[k]
    if (!f.positive && (v.effects.immunity || this.rng() < v.resist)) {
      this.emit('immune', u, v)
      return
    }
    v.effects[k] = {
      source: u.id,
      power,
      stacks: Math.min(f.stacks, 1 + (v.effects[k]?.stacks || 0)),
      end: this.tick + f.duration * fps,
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
    const magic = u.job >= 3,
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
      v.state = 'death'
      v.effects = {}
      this.trace('death ' + v.name)
    } else if (!v.pending && n) {
      v.state = 'hit'
      v.until = this.tick + 4
    }
    if (v.boss && v.phase === 1 && v.hp < v.max * 0.5 && alive(v)) {
      v.phase = 2
      this.apply(v, v, 'taunt', 0)
      this.apply(v, v, 'expose', 0)
      v.mp = 100
    }
  }
  start(u: Unit, slot: number) {
    if (u.pending || !alive(u) || (slot >= 0 && !this.ready(u, slot))) return
    const s = S[J[u.job].skills[slot]],
      target = this.select(u, s?.effect)
    if (!target) return
    if (s) {
      u.cd[slot] = this.tick + s.cd * fps
      u.mp -= s.mana
      if (!u.enemy) this.metrics.casts++
    }
    const delay = slot === 3 ? 13 : slot >= 0 ? 8 : 6
    u.pending = { slot, target: target.id, at: this.tick + delay }
    u.target = target.id
    u.state = slot === 3 ? 'ultimate' : slot >= 0 ? 'skill' + (slot + 1) : 'attack'
    u.next = this.tick + Math.round(fps * (s?.cd ? 1 : u.interval) * (u.effects.slow ? 1.6 : 1))
    u.until = this.tick + delay + 6
    this.emit('swing', u, target, delay, slot)
  }
  strike(u: Unit, p: NonNullable<Unit['pending']>) {
    const s = S[J[u.job].skills[p.slot]],
      effect = s?.effect || 'basic'
    let v = this.units[p.target]
    if (!v || (!alive(v) && effect !== 'revive')) v = this.select(u, effect)!
    if (!v) return
    const ratio = s ? skillRatio(s.power, u.levels[p.slot], u.awake && p.slot === 3) : 1
    const amount = Math.round(u.atk * ratio)
    const friends = this.units.filter((w) => u.enemy === w.enemy && alive(w))
    if (!s) u.mp = Math.min(100, u.mp + 18)
    if (effect === 'heal') this.heal(u, v, amount)
    else if (effect === 'cleanse' || effect === 'revive') {
      if (!alive(v) && effect === 'revive') {
        v.hp = 1
        v.state = 'revive'
        v.until = this.tick + 10
        this.emit('revive', u, v)
        friends.push(v)
      }
      for (const w of friends) {
        for (const name of Object.keys(w.effects) as Status[])
          if (!fx[name].positive) delete w.effects[name]
        this.heal(u, w, amount)
      }
    } else if (effect === 'ward' || effect === 'shield') {
      for (const w of effect === 'ward' ? friends : [v]) {
        w.shield = Math.min(w.max, w.shield + amount)
        this.emit('absorb', u, w, amount)
      }
    } else if (effect === 'summon') this.apply(u, u, 'summon', amount * 0.56)
    else {
      if (effect === 'taunt') this.apply(u, u, 'taunt', 0)
      const targets = ['aoe', 'taunt'].includes(effect)
        ? this.units.filter((w) => w.enemy !== u.enemy && alive(w))
        : [v]
      for (const w of targets) {
        this.hit(u, w, ratio)
        if (effect === 'twin') this.hit(u, w, ratio)
        if (alive(w) && effect in fx && effect !== 'taunt')
          this.apply(u, w, effect as Status, u.atk * 0.35)
      }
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
      if (c.kind === 'cast' && c.who < 5) this.start(this.units[c.who], c.slot!)
      if (c.kind === 'auto') this.auto = !this.auto
      if (c.kind === 'ult') this.ult = !this.ult
      if (c.kind === 'quit') {
        this.result = 'loss'
        return
      }
    }
    if (this.pauseUntil > this.tick) return
    for (const u of this.units.filter(alive)) {
      if (!alive(u)) continue
      if (u.until <= this.tick && !u.pending) u.state = 'idle'
      if (this.tick % fps === 0) u.mp = Math.min(100, u.mp + 6 + (J[u.job].trait.mana ?? 0))
      for (const k of Object.keys(u.effects) as Status[]) {
        const e = u.effects[k]
        if (!e) continue
        if (fx[k].periodic && this.tick % fps === 0) {
          if (k === 'summon') {
            const t = this.select(u, 'basic')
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
      if (u.effects.freeze || u.effects.stun || u.effects.sleep || u.effects.fear) {
        u.state = 'stun'
        continue
      }
      if (u.pending && u.pending.at <= this.tick) {
        this.strike(u, u.pending)
        u.pending = null
      }
      if (!u.pending && u.next <= this.tick) {
        const canUlt = u.enemy || this.ult
        const choice =
          (u.enemy || this.auto) && (!canUlt || u.mp < 42)
            ? [0, 1, 2].find((i) => {
                const e = S[J[u.job].skills[i]].effect
                return (
                  this.ready(u, i) &&
                  (!['heal', 'cleanse'].includes(e) ||
                    this.units.some((v) => v.enemy === u.enemy && alive(v) && v.hp < v.max * 0.78))
                )
              })
            : undefined
        this.start(u, canUlt && this.ready(u, 3) ? 3 : (choice ?? -1))
      }
    }
    const survivors = this.units.filter((u) => !u.enemy && alive(u))
    if (!survivors.length || this.tick >= fps * C.limit) this.result = 'loss'
    else if (!this.units.some((u) => u.enemy && alive(u))) {
      if (this.wave === this.waves.length) {
        this.result = 'win'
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

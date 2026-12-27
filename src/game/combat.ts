export const fps = 20
export type UnitState =
  'IDLE' | 'MOVING' | 'CASTING' | 'CHANNELING' | 'RECOVERING' | 'CC_LOCKED' | 'DEAD'

export type ControlMode = 'AUTO' | 'MANUAL'
export type CombatConfig = {
  wave?: 'keep' | 'reset'
  wipe?: 'keep' | 'reset'
}
export const activeSlots = ['Basic Skill', 'Upper Skill', 'Signature Skill'] as const
export const signatureSlot = activeSlots.indexOf('Signature Skill')
export type SlotName = 'Normal Attack' | (typeof activeSlots)[number]

export type Aim = 'self' | 'weakest' | 'revive' | 'back' | 'foe'
export const effectKinds = ['damage', 'heal', 'shield', 'dispel', 'revive', 'status'] as const
export const effectScopes = ['target', 'self', 'allies', 'foes'] as const
// Effects resolve in order on every hit frame. `ratio` is a share of the skill's scaled power (1 if absent).
export type SkillEffect = {
  kind: (typeof effectKinds)[number]
  to: (typeof effectScopes)[number]
  ratio?: number
  status?: string
  seconds?: number
  flat?: number
}
export type SkillRow = {
  id: number
  name: string
  thai: string
  power: number
  cd: number
  mana: number
  aim: Aim
  hits?: number
  effects: SkillEffect[]
}

export type Skill = {
  slotName: SlotName
  slot: number
  cooldown: number
  cooldown_remaining: number
  priority: number
  cast_time: number
  channel_time: number
  recovery_time: number
  target_policy: Aim
  conditions: ('injured' | 'reserveMana' | 'ultimate')[]
  hit_frames: number[]
  interruptible: boolean
}
export type Cast = {
  skill: Skill
  started: number
  target: number
}

const hitGap = 3
// All times are ticks relative to skill start. Basic attacks use slot -1.
export function makeSkill(slot: number, seconds: number, row?: SkillRow): Skill {
  const hits = row?.hits ?? 1
  const cast = slot < 0 ? 6 : slot === signatureSlot ? 13 : 8
  const conditions: Skill['conditions'] =
    slot === signatureSlot ? ['ultimate'] : slot < 0 ? [] : ['reserveMana']
  if (row?.aim === 'weakest' && row.effects.some((e) => e.kind === 'heal')) conditions.push('injured')
  return {
    slot,
    slotName: slot === -1 ? 'Normal Attack' : activeSlots[slot],
    cooldown: Math.round(seconds * fps),
    cooldown_remaining: 0,
    priority: slot < 0 ? 0 : slot === signatureSlot ? 4 : 3 - slot,
    cast_time: cast,
    channel_time: (hits - 1) * hitGap,
    recovery_time: 6,
    target_policy: row?.aim ?? 'foe',
    conditions,
    hit_frames: Array.from({ length: hits }, (_, i) => cast + i * hitGap),
    interruptible: slot === -1,
  }
}

export function selectSkill(skills: Skill[], eligible: (skill: Skill) => boolean) {
  let best: Skill | undefined
  for (const skill of skills) {
    if (skill.cooldown_remaining || !eligible(skill)) continue
    if (
      !best ||
      skill.priority > best.priority ||
      (skill.priority === best.priority && skill.slot < best.slot)
    )
      best = skill
  }
  return best
}

type UnitEvent = { tick: number; unitId: number }
type SkillEvent = UnitEvent & { slot: number }
type TargetEvent = SkillEvent & { targetId: number }
type CombatEvents = {
  onSkillStart: TargetEvent
  onHitFrame: TargetEvent & { offset: number }
  onCooldownReady: SkillEvent
  onStateChange: UnitEvent & { from: UnitState; to: UnitState }
}

export class CombatEmitter {
  private listeners: { [K in keyof CombatEvents]: Set<(event: CombatEvents[K]) => void> } = {
    onSkillStart: new Set(),
    onHitFrame: new Set(),
    onCooldownReady: new Set(),
    onStateChange: new Set(),
  }

  on<K extends keyof CombatEvents>(name: K, listener: (event: CombatEvents[K]) => void) {
    const listeners = this.listeners[name]
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  emit<K extends keyof CombatEvents>(name: K, event: CombatEvents[K]) {
    for (const listener of this.listeners[name]) listener(event)
  }
}

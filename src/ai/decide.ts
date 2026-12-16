import { HEROES, type Command, type Difficulty, type Fighter, type Stance } from '../combat/types'

export interface AiProfile {
  reactionMs: number
  blockChance: number
  parryChance: number
  dodgeGbChance: number
  turtleMs: number
  attackCooldown: number
  heavyChance: number
  feintChance: number
  offense: number
}

export const AI_PROFILES: Record<Difficulty, AiProfile> = {
  easy: {
    reactionMs: 400,
    blockChance: 0.42,
    parryChance: 0.05,
    dodgeGbChance: 0.25,
    turtleMs: 2400,
    attackCooldown: 980,
    heavyChance: 0.15,
    feintChance: 0,
    offense: 0.38,
  },
  normal: {
    reactionMs: 240,
    blockChance: 0.72,
    parryChance: 0.18,
    dodgeGbChance: 0.45,
    turtleMs: 1700,
    attackCooldown: 640,
    heavyChance: 0.28,
    feintChance: 0.08,
    offense: 0.62,
  },
  hard: {
    reactionMs: 140,
    blockChance: 0.88,
    parryChance: 0.36,
    dodgeGbChance: 0.7,
    turtleMs: 1100,
    attackCooldown: 430,
    heavyChance: 0.34,
    feintChance: 0.28,
    offense: 0.78,
  },
}

export type ReactPlan = 'none' | 'block' | 'parry' | 'dodge'

export interface AiMemory {
  trackedSwing: number
  reactLeft: number
  plan: ReactPlan
  planDir: Stance
  cooldown: number
  turtleMs: number
  feintArmed: boolean
}

export function initialMemory(): AiMemory {
  return {
    trackedSwing: 0,
    reactLeft: 0,
    plan: 'none',
    planDir: 'top',
    cooldown: 400,
    turtleMs: 0,
    feintArmed: false,
  }
}

export interface AiView {
  self: Fighter
  foe: Fighter
  difficulty: Difficulty
  distance: number
}

const STANCES: readonly Stance[] = ['left', 'top', 'right']

function pickStance(rng: () => number): Stance {
  const index = Math.min(STANCES.length - 1, Math.floor(rng() * STANCES.length))
  return STANCES[index] ?? 'top'
}

export function decide(view: AiView, memory: AiMemory, dt: number, rng: () => number): { memory: AiMemory; command: Command } {
  const profile = AI_PROFILES[view.difficulty]
  const m: AiMemory = { ...memory }
  const self = view.self
  const foe = view.foe
  m.cooldown = Math.max(0, m.cooldown - dt)

  if (foe.phase === 'idle') m.turtleMs += dt
  else m.turtleMs = 0

  const threatening = (foe.phase === 'startup' || foe.phase === 'active') && foe.attack !== null
  if (threatening && foe.swingId !== m.trackedSwing) {
    m.trackedSwing = foe.swingId
    m.reactLeft = profile.reactionMs
    m.plan = 'none'
    m.planDir = foe.attackDir ?? foe.stance
  }
  if (!threatening) {
    m.plan = 'none'
    m.reactLeft = 0
  } else if (m.reactLeft > 0) {
    m.reactLeft -= dt
    if (m.reactLeft <= 0 && foe.attack) {
      const roll = rng()
      m.planDir = foe.attackDir ?? foe.stance
      if (foe.attack === 'guardbreak') {
        m.plan = roll < profile.dodgeGbChance ? 'dodge' : 'none'
      } else if (roll < profile.parryChance) {
        m.plan = 'parry'
      } else if (roll < profile.parryChance + profile.blockChance) {
        m.plan = 'block'
      } else {
        m.plan = 'none'
      }
    }
  }

  let action: Command['action'] = null
  let stance: Stance = self.stance

  if (self.phase === 'startup' && self.attack === 'heavy' && m.feintArmed && self.phaseTime > 130 && self.phaseTime < 320) {
    action = 'feint'
    m.feintArmed = false
    m.cooldown = 180
  }

  if (self.phase === 'idle' && action === null) {
    if (m.plan === 'parry') {
      action = 'heavy'
      stance = m.planDir
    } else if (m.plan === 'dodge') {
      action = 'dodge'
    } else if (m.plan === 'block') {
      stance = m.planDir
    } else if (m.turtleMs >= profile.turtleMs && view.distance < HEROES[self.hero].range + 0.15 && m.cooldown <= 0) {
      action = 'guardbreak'
      m.cooldown = profile.attackCooldown
      m.turtleMs = 0
    } else if (m.cooldown <= 0 && view.distance <= HEROES[self.hero].range) {
      const punish = foe.phase === 'guardbroken' || foe.phase === 'stagger' || foe.phase === 'recovery'
      if (punish || rng() < profile.offense) {
        const heavy = foe.phase === 'guardbroken' || rng() < profile.heavyChance
        action = heavy ? 'heavy' : 'light'
        m.feintArmed = heavy && rng() < profile.feintChance
        if (!punish && rng() < 0.55) stance = pickStance(rng)
        m.cooldown = profile.attackCooldown
      }
    }
  }

  if (m.plan === 'block' || m.plan === 'parry') stance = m.planDir

  let moveZ = 0
  let moveX = 0
  const preferred = HEROES[self.hero].range * 0.82
  if (self.phase === 'idle') {
    if (view.distance > preferred + 0.15) moveZ = 1
    else if (view.distance < 1.2) moveZ = -0.35
  }
  if (action === 'dodge') moveX = rng() < 0.5 ? -1 : 1

  return { memory: m, command: { moveX, moveZ, stance, action } }
}

export type Stance = 'left' | 'top' | 'right'
export type AttackKind = 'light' | 'heavy' | 'guardbreak'
export type ActionKind = AttackKind | 'dodge' | 'feint'
export type Phase =
  | 'idle'
  | 'startup'
  | 'active'
  | 'recovery'
  | 'dodge'
  | 'stagger'
  | 'guardbroken'
  | 'execution'
  | 'dead'
export type HeroId = 'hoplite' | 'toa'
export type FactionId = 'aztec' | 'mongol' | 'spartan' | 'maori'
export type RoleId = 'assassin' | 'vanguard' | 'heavy'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type StrikeResult = 'hit' | 'block' | 'parry' | 'guardbreak' | 'dodge' | 'whiff'
export type FighterId = 'player' | 'ai'

export interface AttackProfile {
  kind: AttackKind
  startup: number
  active: number
  recovery: number
  stamina: number
  chip: number
}

export const ATTACKS: Record<AttackKind, AttackProfile> = {
  light: { kind: 'light', startup: 200, active: 90, recovery: 320, stamina: 14, chip: 0 },
  heavy: { kind: 'heavy', startup: 460, active: 110, recovery: 480, stamina: 24, chip: 4 },
  guardbreak: { kind: 'guardbreak', startup: 520, active: 130, recovery: 540, stamina: 30, chip: 0 },
}

export const PARRY_OPEN = 70
export const PARRY_CLOSE = 280
export const BUFFER_MS = 180
export const EXHAUST_MS = 1600
export const DODGE_MS = 430
export const IFRAME_START = 40
export const IFRAME_END = 250
export const DODGE_SPEED = 5.2
export const DODGE_STAMINA = 16
export const BLOCK_STAMINA = 10
export const STAGGER_PARRY_MS = 480
export const STAGGER_HEAVY_BLOCK_MS = 260
export const GUARD_BROKEN_MS = 1180
export const FEINT_REFUND = 0.45
export const FEINT_RECOVERY_MS = 150
export const MAX_HEALTH = 100
export const MAX_STAMINA = 100
export const ARENA_RADIUS = 6.6
export const BODY_RADIUS = 0.62
export const EXHAUST_SLOW = 1.45
export const VULN_DAMAGE = 1.25

export interface HeroDef {
  id: HeroId
  name: string
  faction: FactionId
  role: RoleId
  weapon: string
  range: number
  lightDamage: number
  heavyDamage: number
  speed: number
  staminaRegen: number
}

export const HEROES: Record<HeroId, HeroDef> = {
  hoplite: {
    id: 'hoplite',
    name: 'Hoplite',
    faction: 'spartan',
    role: 'vanguard',
    weapon: 'spear and shield',
    range: 2.62,
    lightDamage: 12,
    heavyDamage: 24,
    speed: 4.5,
    staminaRegen: 22,
  },
  toa: {
    id: 'toa',
    name: 'Toa Warrior',
    faction: 'maori',
    role: 'vanguard',
    weapon: 'taiaha',
    range: 2.4,
    lightDamage: 14,
    heavyDamage: 29,
    speed: 4.25,
    staminaRegen: 20,
  },
}

export interface FactionDef {
  id: FactionId
  name: string
  ink: string
  accent: string
}

export const FACTIONS: readonly FactionDef[] = [
  { id: 'aztec', name: 'Aztec', ink: '#14695a', accent: '#e2b657' },
  { id: 'mongol', name: 'Mongol', ink: '#1d3e66', accent: '#d5d8dc' },
  { id: 'spartan', name: 'Spartan', ink: '#8d2e2a', accent: '#d3924e' },
  { id: 'maori', name: 'Maori', ink: '#1c4a38', accent: '#f0ddc0' },
]

export interface RosterSlot {
  faction: FactionId
  role: RoleId
  hero: HeroId | null
  label: string
}

export const ROSTER: readonly RosterSlot[] = [
  { faction: 'aztec', role: 'assassin', hero: null, label: 'Assassin' },
  { faction: 'aztec', role: 'vanguard', hero: null, label: 'Vanguard' },
  { faction: 'aztec', role: 'heavy', hero: null, label: 'Heavy' },
  { faction: 'mongol', role: 'assassin', hero: null, label: 'Assassin' },
  { faction: 'mongol', role: 'vanguard', hero: null, label: 'Vanguard' },
  { faction: 'mongol', role: 'heavy', hero: null, label: 'Heavy' },
  { faction: 'spartan', role: 'assassin', hero: null, label: 'Assassin' },
  { faction: 'spartan', role: 'vanguard', hero: 'hoplite', label: 'Hoplite' },
  { faction: 'spartan', role: 'heavy', hero: null, label: 'Heavy' },
  { faction: 'maori', role: 'assassin', hero: null, label: 'Assassin' },
  { faction: 'maori', role: 'vanguard', hero: 'toa', label: 'Toa Warrior' },
  { faction: 'maori', role: 'heavy', hero: null, label: 'Heavy' },
]

export interface BufferedAction {
  action: ActionKind
  age: number
}

export interface Fighter {
  id: FighterId
  hero: HeroId
  health: number
  stamina: number
  stance: Stance
  phase: Phase
  attack: AttackKind | null
  attackDir: Stance | null
  phaseTime: number
  swingId: number
  exhausted: boolean
  exhaustTimer: number
  x: number
  z: number
  yaw: number
  roundsWon: number
  buffer: BufferedAction | null
  recoverFor: number
  dodgeX: number
  dodgeZ: number
  moveX: number
  moveZ: number
  lunged: boolean
}

export interface Command {
  moveX: number
  moveZ: number
  stance: Stance | null
  action: ActionKind | null
}

export interface DuelState {
  fighters: [Fighter, Fighter]
  hitstop: number
  time: number
  arenaRadius: number
}

export interface CombatEvent {
  result: StrikeResult
  attacker: 0 | 1
  defender: 0 | 1
  damage: number
  attack: AttackKind
  direction: Stance
  lethal: boolean
  execution: boolean
}

export const IDLE_COMMAND: Command = { moveX: 0, moveZ: 0, stance: null, action: null }

export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`)
}

export function otherHero(hero: HeroId): HeroId {
  switch (hero) {
    case 'hoplite':
      return 'toa'
    case 'toa':
      return 'hoplite'
    default:
      return assertNever(hero)
  }
}

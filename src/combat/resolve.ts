import {
  ATTACKS,
  BLOCK_STAMINA,
  HEROES,
  IFRAME_END,
  IFRAME_START,
  PARRY_CLOSE,
  PARRY_OPEN,
  VULN_DAMAGE,
  assertNever,
  type AttackKind,
  type HeroId,
  type Phase,
  type Stance,
  type StrikeResult,
} from './types'

export interface DefenderView {
  phase: Phase
  stance: Stance
  attack: AttackKind | null
  attackDir: Stance | null
  phaseTime: number
  exhausted: boolean
  stamina: number
  health: number
}

export interface StrikeInput {
  attack: AttackKind
  direction: Stance
  attackerHero: HeroId
  defender: DefenderView
  distance: number
  range: number
  attackerRoundsWon: number
}

export interface StrikeOutcome {
  result: StrikeResult
  damage: number
  lethal: boolean
  execution: boolean
  blockStamina: number
  staggerAttacker: boolean
  guardBreakDefender: boolean
}

export function damageFor(hero: HeroId, kind: AttackKind): number {
  const stats = HEROES[hero]
  switch (kind) {
    case 'light':
      return stats.lightDamage
    case 'heavy':
      return stats.heavyDamage
    case 'guardbreak':
      return 6
    default:
      return assertNever(kind)
  }
}

function blank(result: StrikeResult): StrikeOutcome {
  return {
    result,
    damage: 0,
    lethal: false,
    execution: false,
    blockStamina: 0,
    staggerAttacker: false,
    guardBreakDefender: false,
  }
}

function finish(health: number, damage: number, roundsWon: number, result: StrikeResult, extra: Partial<StrikeOutcome> = {}): StrikeOutcome {
  const lethal = damage > 0 && health - damage <= 0
  return {
    result,
    damage,
    lethal,
    execution: lethal && roundsWon + 1 >= 2,
    blockStamina: 0,
    staggerAttacker: false,
    guardBreakDefender: false,
    ...extra,
  }
}

export function isParry(defender: DefenderView, direction: Stance): boolean {
  return defender.phase === 'startup'
    && defender.attack === 'heavy'
    && defender.attackDir === direction
    && defender.phaseTime >= PARRY_OPEN
    && defender.phaseTime <= PARRY_CLOSE
}

export function canBlock(defender: DefenderView, direction: Stance): boolean {
  return !defender.exhausted
    && defender.stamina > 0
    && defender.phase === 'idle'
    && defender.stance === direction
}

export function resolveStrike(input: StrikeInput): StrikeOutcome {
  const defender = input.defender
  if (defender.phase === 'dead' || defender.phase === 'execution') return blank('whiff')
  if (input.distance > input.range) return blank('whiff')

  const dodging = defender.phase === 'dodge'
    && defender.phaseTime >= IFRAME_START
    && defender.phaseTime <= IFRAME_END
  if (dodging) return blank('dodge')

  if (input.attack === 'guardbreak') {
    return finish(defender.health, damageFor(input.attackerHero, 'guardbreak'), input.attackerRoundsWon, 'guardbreak', {
      guardBreakDefender: true,
    })
  }

  if (isParry(defender, input.direction)) {
    return blank('parry')
  }

  if (canBlock(defender, input.direction)) {
    const chip = ATTACKS[input.attack].chip
    return finish(defender.health, chip, input.attackerRoundsWon, 'block', {
      blockStamina: BLOCK_STAMINA,
      staggerAttacker: input.attack === 'heavy',
    })
  }

  let damage = damageFor(input.attackerHero, input.attack)
  const open = defender.exhausted || defender.phase === 'guardbroken' || defender.phase === 'stagger'
  if (open) damage = Math.round(damage * VULN_DAMAGE)
  return finish(defender.health, damage, input.attackerRoundsWon, 'hit')
}

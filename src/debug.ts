import type { Difficulty, HeroId, Stance } from './combat/types'

export interface Snapshot {
  screen: string
  frames: number
  playerHealth: number
  enemyHealth: number
  playerStance: Stance | null
  enemyStance: Stance | null
  playerRounds: number
  enemyRounds: number
  playerPhase: string
  enemyPhase: string
  callout: string
  quality: string
}

export interface DebugApi {
  getSnapshot: () => Snapshot
  startDuel: (difficulty?: Difficulty, hero?: HeroId) => void
  holdShowcase: () => void
  showcaseImpact: (kind: 'hit' | 'parry') => void
  primeOpenHit: () => void
  attack: (kind: 'light' | 'heavy') => void
}

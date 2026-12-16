import type { Difficulty, HeroId, Stance } from '../combat/types'
import type { Quality } from '../render/world'

export type ScreenId = 'title' | 'select' | 'intro' | 'fight' | 'roundEnd' | 'matchEnd'

export interface FighterCard {
  name: string
  health: number
  stamina: number
  stance: Stance
  rounds: number
  broken: boolean
  exhausted: boolean
}

export interface UiView {
  screen: ScreenId
  quality: Quality
  difficulty: Difficulty
  picked: HeroId | null
  roundLabel: string
  callout: string
  calloutKind: string
  banner: string
  showBanner: boolean
  matchTitle: string
  matchScore: string
  flash: number
  player: FighterCard
  enemy: FighterCard
}

export interface UiHooks {
  enter: () => void
  back: () => void
  pick: (hero: HeroId) => void
  difficulty: (difficulty: Difficulty) => void
  fight: () => void
  rematch: () => void
  change: () => void
  quality: (quality: Quality) => void
}

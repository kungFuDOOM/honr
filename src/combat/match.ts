export type RoundCall = 'fight' | 'next' | 'match' | 'draw'

export function judgeRound(aRounds: number, bRounds: number, aHealth: number, bHealth: number): RoundCall {
  if (aHealth <= 0 && bHealth <= 0) return 'draw'
  if (aHealth > 0 && bHealth > 0) return 'fight'
  if (aRounds >= 2 || bRounds >= 2) return 'match'
  return 'next'
}

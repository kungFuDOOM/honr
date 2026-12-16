import { describe, expect, it } from 'vitest'
import { judgeRound } from '../src/combat/match'
import { canBlock, isParry } from '../src/combat/resolve'
import { createDuel, fighterDistance, stepDuel } from '../src/combat/step'
import {
  ATTACKS,
  HEROES,
  IDLE_COMMAND,
  type Command,
  type DuelState,
  type Stance,
} from '../src/combat/types'

function place(state: DuelState, gap = 1.8): void {
  state.fighters[0].x = 0
  state.fighters[0].z = -gap / 2
  state.fighters[1].x = 0
  state.fighters[1].z = gap / 2
}

function cmd(action: Command['action'] = null, stance: Stance | null = null): Command {
  return { moveX: 0, moveZ: 0, stance, action }
}

function stepUntil(state: DuelState, player: Command, frames = 40): ReturnType<typeof stepDuel> {
  const events = []
  let first = player
  for (let i = 0; i < frames; i += 1) {
    const found = stepDuel(state, { player: first, ai: IDLE_COMMAND }, 20)
    first = cmd(null, player.stance)
    events.push(...found)
    if (found.length > 0) break
  }
  return events
}

describe('strike resolution', () => {
  it('blocks when the guard matches and the defender is idle', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[1].stance = 'left'
    const events = stepUntil(state, cmd('light', 'left'))
    expect(events[0]?.result).toBe('block')
    expect(state.fighters[1].health).toBe(100)
    expect(state.fighters[1].stamina).toBeLessThan(100)
  })

  it('lands a light when the guard does not match', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[1].stance = 'top'
    const events = stepUntil(state, cmd('light', 'left'))
    expect(events[0]?.result).toBe('hit')
    expect(state.fighters[1].health).toBe(100 - HEROES.hoplite.lightDamage)
  })

  it('chips through a heavy that is blocked', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[1].stance = 'right'
    const events = stepUntil(state, cmd('heavy', 'right'), 50)
    expect(events[0]?.result).toBe('block')
    expect(state.fighters[1].health).toBe(100 - ATTACKS.heavy.chip)
    expect(state.fighters[0].phase).toBe('stagger')
  })

  it('parries a matching heavy started just before impact', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    const attacker = state.fighters[0]
    const defender = state.fighters[1]
    attacker.phase = 'startup'
    attacker.attack = 'light'
    attacker.attackDir = 'left'
    attacker.stance = 'left'
    attacker.phaseTime = 190
    attacker.swingId = 2
    defender.phase = 'startup'
    defender.attack = 'heavy'
    defender.attackDir = 'left'
    defender.stance = 'left'
    defender.phaseTime = 150
    defender.swingId = 1
    const events = stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(events.map((event) => event.result)).toContain('parry')
    expect(defender.health).toBe(100)
    expect(attacker.phase).toBe('stagger')
  })

  it('does not parry outside the window or with the wrong guard', () => {
    const defender = {
      phase: 'startup' as const,
      stance: 'left' as const,
      attack: 'heavy' as const,
      attackDir: 'left' as const,
      phaseTime: 40,
      exhausted: false,
      stamina: 100,
      health: 100,
    }
    expect(isParry(defender, 'left')).toBe(false)
    expect(isParry({ ...defender, phaseTime: 160 }, 'right')).toBe(false)
    expect(isParry({ ...defender, phaseTime: 160, attack: 'light' }, 'left')).toBe(false)
    expect(isParry({ ...defender, phaseTime: 160 }, 'left')).toBe(true)
  })

  it('whiffs when the strike is out of range', () => {
    const state = createDuel('hoplite', 'toa')
    place(state, 6)
    const events = stepUntil(state, cmd('light', 'left'))
    expect(events[0]?.result).toBe('whiff')
    expect(state.fighters[1].health).toBe(100)
  })

  it('lets a dodge iframe slip the hit and punishes a late dodge', () => {
    const safe = createDuel('hoplite', 'toa')
    place(safe)
    safe.fighters[0].phase = 'startup'
    safe.fighters[0].attack = 'light'
    safe.fighters[0].attackDir = 'top'
    safe.fighters[0].phaseTime = 190
    safe.fighters[1].phase = 'dodge'
    safe.fighters[1].phaseTime = 80
    const dodged = stepDuel(safe, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(dodged[0]?.result).toBe('dodge')
    expect(safe.fighters[1].health).toBe(100)

    const early = createDuel('hoplite', 'toa')
    place(early)
    early.fighters[0].phase = 'startup'
    early.fighters[0].attack = 'light'
    early.fighters[0].attackDir = 'top'
    early.fighters[0].phaseTime = 190
    early.fighters[1].phase = 'dodge'
    early.fighters[1].phaseTime = 0
    const tagged = stepDuel(early, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 16)
    expect(tagged[0]?.result).toBe('hit')
  })

  it('breaks a matched guard and opens a counter', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[1].stance = 'top'
    const opened = stepUntil(state, cmd('guardbreak', 'top'), 60)
    expect(opened[0]?.result).toBe('guardbreak')
    expect(state.fighters[1].phase).toBe('guardbroken')
    expect(canBlock({
      phase: state.fighters[1].phase,
      stance: 'top',
      attack: null,
      attackDir: null,
      phaseTime: 0,
      exhausted: false,
      stamina: 80,
      health: state.fighters[1].health,
    }, 'top')).toBe(false)

    state.fighters[0].phase = 'startup'
    state.fighters[0].attack = 'light'
    state.fighters[0].attackDir = 'top'
    state.fighters[0].phaseTime = 190
    state.hitstop = 0
    const punish = stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(punish[0]?.result).toBe('hit')
    expect(punish[0]?.damage).toBe(Math.round(HEROES.hoplite.lightDamage * 1.25))
  })

  it('makes an exhausted fighter slow and unable to block', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[0].stamina = 10
    stepDuel(state, { player: cmd('heavy', 'left'), ai: IDLE_COMMAND }, 20)
    expect(state.fighters[0].stamina).toBe(0)
    expect(state.fighters[0].exhausted).toBe(true)
    expect(state.fighters[0].phase).toBe('startup')

    const tired = createDuel('toa', 'hoplite')
    place(tired)
    tired.fighters[0].exhausted = true
    tired.fighters[0].exhaustTimer = 5000
    tired.fighters[0].stamina = 0
    tired.fighters[0].stance = 'left'
    stepDuel(tired, { player: cmd('light', 'left'), ai: IDLE_COMMAND }, 20)
    expect(tired.fighters[0].phase).toBe('startup')
    for (let i = 0; i < 12; i += 1) stepDuel(tired, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(tired.fighters[0].phase).toBe('startup')

    const victim = createDuel('hoplite', 'toa')
    place(victim)
    victim.fighters[1].exhausted = true
    victim.fighters[1].exhaustTimer = 5000
    victim.fighters[1].stamina = 0
    victim.fighters[1].stance = 'left'
    victim.fighters[0].phase = 'startup'
    victim.fighters[0].attack = 'light'
    victim.fighters[0].attackDir = 'left'
    victim.fighters[0].phaseTime = 190
    const events = stepDuel(victim, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(events[0]?.result).toBe('hit')
    expect(events[0]?.damage).toBe(Math.round(HEROES.hoplite.lightDamage * 1.25))
  })

  it('cancels a heavy during startup and refuses a feint after it lands', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[0].stamina = 80
    stepDuel(state, { player: cmd('heavy', 'right'), ai: IDLE_COMMAND }, 20)
    stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 100)
    expect(state.fighters[0].phase).toBe('startup')
    const before = state.fighters[0].stamina
    stepDuel(state, { player: cmd('feint'), ai: IDLE_COMMAND }, 20)
    expect(state.fighters[0].phase).toBe('recovery')
    expect(state.fighters[0].attack).toBeNull()
    expect(state.fighters[0].stamina).toBeGreaterThan(before)
    for (let i = 0; i < 40; i += 1) stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 20)
    expect(state.fighters[1].health).toBe(100)

    const late = createDuel('hoplite', 'toa')
    place(late)
    late.fighters[0].phase = 'active'
    late.fighters[0].attack = 'heavy'
    late.fighters[0].attackDir = 'top'
    late.fighters[0].phaseTime = 10
    stepDuel(late, { player: cmd('feint'), ai: IDLE_COMMAND }, 20)
    expect(late.fighters[0].attack).toBe('heavy')
    expect(late.fighters[0].phase).toBe('active')
  })

  it('buffers the next attack through recovery and drops a stale buffer', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[0].phase = 'recovery'
    state.fighters[0].phaseTime = 0
    state.fighters[0].recoverFor = 80
    state.fighters[0].buffer = { action: 'light', age: 0 }
    stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 100)
    expect(state.fighters[0].phase).toBe('startup')
    expect(state.fighters[0].attack).toBe('light')

    const stale = createDuel('hoplite', 'toa')
    stale.fighters[0].phase = 'recovery'
    stale.fighters[0].phaseTime = 0
    stale.fighters[0].recoverFor = 400
    stale.fighters[0].buffer = { action: 'heavy', age: 0 }
    stepDuel(stale, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 200)
    expect(stale.fighters[0].buffer).toBeNull()
    stepDuel(stale, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 250)
    expect(stale.fighters[0].phase).toBe('idle')
    expect(stale.fighters[0].attack).toBeNull()
  })

  it('regenerates stamina only while idle and fresh', () => {
    const state = createDuel('hoplite', 'toa')
    state.fighters[0].stamina = 40
    stepDuel(state, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 1000)
    expect(state.fighters[0].stamina).toBeCloseTo(62, 5)
  })

  it('uses an execution only on the match-winning kill', () => {
    const deciding = createDuel('hoplite', 'toa')
    place(deciding)
    deciding.fighters[0].roundsWon = 1
    deciding.fighters[1].health = 8
    const finalBlow = stepUntil(deciding, cmd('light', 'left'))
    expect(finalBlow[0]?.execution).toBe(true)
    expect(deciding.fighters[0].roundsWon).toBe(2)
    expect(deciding.fighters[0].phase).toBe('execution')
    expect(deciding.fighters[1].phase).toBe('execution')

    const opener = createDuel('toa', 'hoplite')
    place(opener)
    opener.fighters[1].health = 8
    const first = stepUntil(opener, cmd('light', 'right'))
    expect(first[0]?.lethal).toBe(true)
    expect(first[0]?.execution).toBe(false)
    expect(opener.fighters[0].roundsWon).toBe(1)
    expect(opener.fighters[1].phase).toBe('dead')
  })

  it('scores a best of three, including a double-ko draw', () => {
    expect(judgeRound(0, 0, 100, 100)).toBe('fight')
    expect(judgeRound(1, 0, 100, 0)).toBe('next')
    expect(judgeRound(2, 1, 40, 0)).toBe('match')
    expect(judgeRound(1, 1, 0, 0)).toBe('draw')
    expect(fighterDistance(createDuel('hoplite', 'toa').fighters[0], createDuel('hoplite', 'toa').fighters[1])).toBeGreaterThan(2)
  })
})

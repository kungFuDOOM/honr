import { describe, expect, it } from 'vitest'
import { AI_PROFILES, decide, initialMemory, type AiMemory } from '../src/ai/decide'
import { createDuel, fighterDistance, stepDuel } from '../src/combat/step'
import { ATTACKS, IDLE_COMMAND, type Command, type Difficulty, type DuelState } from '../src/combat/types'

function place(state: DuelState): void {
  state.fighters[0].x = 0
  state.fighters[0].z = -0.9
  state.fighters[1].x = 0
  state.fighters[1].z = 0.9
}

function hold(memory: AiMemory): AiMemory {
  return { ...memory, cooldown: 5000, turtleMs: 0 }
}

function simulate(difficulty: Difficulty, attack: 'light' | 'heavy', roll: number) {
  const state = createDuel('hoplite', 'toa')
  place(state)
  state.fighters[0].stance = 'left'
  let memory = hold(initialMemory())
  const events = []
  let pressed = false
  for (let t = 0; t < 1400; t += 20) {
    const decision = decide({
      self: state.fighters[1],
      foe: state.fighters[0],
      difficulty,
      distance: fighterDistance(state.fighters[0], state.fighters[1]),
    }, memory, 20, () => roll)
    memory = decision.memory
    const player: Command = {
      moveX: 0,
      moveZ: 0,
      stance: 'left',
      action: pressed ? null : attack,
    }
    pressed = true
    events.push(...stepDuel(state, { player, ai: decision.command }, 20))
    if (events.length > 0) break
  }
  return { state, events, memory }
}

describe('ai decisions', () => {
  it('reacts more slowly on easy than on hard', () => {
    const easy = simulate('easy', 'heavy', 0.4)
    const hard = simulate('hard', 'heavy', 0.4)
    expect(easy.memory.plan === 'block' || easy.events[0]?.result === 'block' || easy.events[0]?.result === 'hit').toBe(true)
    expect(hard.events[0]?.result).toBe('block')
    expect(hard.state.fighters[1].health).toBe(100 - ATTACKS.heavy.chip)

    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[0].phase = 'startup'
    state.fighters[0].attack = 'heavy'
    state.fighters[0].attackDir = 'left'
    state.fighters[0].swingId = 3
    state.fighters[0].phaseTime = 20
    let easyMemory = hold(initialMemory())
    let hardMemory = hold(initialMemory())
    let easyStance: Command['stance'] = 'top'
    let hardStance: Command['stance'] = 'top'
    for (let t = 0; t < 160; t += 20) {
      const easyDecision = decide({
        self: state.fighters[1],
        foe: state.fighters[0],
        difficulty: 'easy',
        distance: 1.8,
      }, easyMemory, 20, () => 0.4)
      const hardDecision = decide({
        self: state.fighters[1],
        foe: state.fighters[0],
        difficulty: 'hard',
        distance: 1.8,
      }, hardMemory, 20, () => 0.4)
      easyMemory = easyDecision.memory
      hardMemory = hardDecision.memory
      easyStance = easyDecision.command.stance
      hardStance = hardDecision.command.stance
    }
    expect(easyMemory.plan).toBe('none')
    expect(easyStance).toBe('top')
    expect(hardMemory.plan).toBe('block')
    expect(hardStance).toBe('left')
    expect(AI_PROFILES.easy.reactionMs).toBeGreaterThan(AI_PROFILES.hard.reactionMs)
  })

  it('parries more readily on hard and mostly blocks on easy', () => {
    const state = createDuel('hoplite', 'toa')
    state.fighters[0].phase = 'startup'
    state.fighters[0].attack = 'light'
    state.fighters[0].attackDir = 'right'
    state.fighters[0].swingId = 8
    state.fighters[0].phaseTime = 30
    let easyMemory = initialMemory()
    let hardMemory = initialMemory()
    let easyAction: Command['action'] = null
    let hardAction: Command['action'] = null
    const elapsed = AI_PROFILES.easy.reactionMs + 40
    for (let t = 0; t < elapsed; t += 20) {
      const easyDecision = decide({
        self: state.fighters[1],
        foe: state.fighters[0],
        difficulty: 'easy',
        distance: 1.6,
      }, easyMemory, 20, () => 0.2)
      const hardDecision = decide({
        self: state.fighters[1],
        foe: state.fighters[0],
        difficulty: 'hard',
        distance: 1.6,
      }, hardMemory, 20, () => 0.2)
      easyMemory = easyDecision.memory
      hardMemory = hardDecision.memory
      easyAction = easyDecision.command.action
      hardAction = hardDecision.command.action
    }
    expect(easyMemory.plan).toBe('block')
    expect(easyAction).toBeNull()
    expect(hardMemory.plan).toBe('parry')
    expect(hardAction).toBe('heavy')
    expect(AI_PROFILES.hard.parryChance).toBeGreaterThan(AI_PROFILES.easy.parryChance)
  })

  it('guard-breaks a fighter who keeps holding still', () => {
    const state = createDuel('hoplite', 'toa')
    place(state)
    state.fighters[0].phase = 'idle'
    state.fighters[1].phase = 'idle'
    const memory = initialMemory()
    memory.turtleMs = 2600
    memory.cooldown = 0
    const decision = decide({
      self: state.fighters[1],
      foe: state.fighters[0],
      difficulty: 'hard',
      distance: fighterDistance(state.fighters[0], state.fighters[1]),
    }, memory, 20, () => 0.9)
    expect(decision.command.action).toBe('guardbreak')

    state.fighters[0].phase = 'startup'
    state.fighters[0].attack = 'light'
    state.fighters[0].swingId = 2
    const busy = decide({
      self: state.fighters[1],
      foe: state.fighters[0],
      difficulty: 'hard',
      distance: 1.5,
    }, { ...initialMemory(), turtleMs: 2600, cooldown: 0 }, 20, () => 0.9)
    expect(busy.memory.turtleMs).toBe(0)
    expect(busy.command.action).not.toBe('guardbreak')
  })

  it('lets a hard fighter block a light and an easy fighter eat it', () => {
    const easy = simulate('easy', 'light', 0.4)
    const hard = simulate('hard', 'light', 0.4)
    expect(easy.events[0]?.result).toBe('hit')
    expect(easy.state.fighters[1].health).toBeLessThan(100)
    expect(hard.events[0]?.result).toBe('block')
    expect(hard.state.fighters[1].health).toBe(100)
    expect(IDLE_COMMAND.action).toBeNull()
  })
})

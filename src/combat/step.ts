import { resolveStrike, type DefenderView, type StrikeOutcome } from './resolve'
import {
  ARENA_RADIUS,
  ATTACKS,
  BODY_RADIUS,
  BUFFER_MS,
  DODGE_MS,
  DODGE_SPEED,
  DODGE_STAMINA,
  EXHAUST_MS,
  EXHAUST_SLOW,
  FEINT_RECOVERY_MS,
  FEINT_REFUND,
  GUARD_BROKEN_MS,
  HEROES,
  IDLE_COMMAND,
  MAX_HEALTH,
  MAX_STAMINA,
  STAGGER_HEAVY_BLOCK_MS,
  STAGGER_PARRY_MS,
  type ActionKind,
  type AttackKind,
  type CombatEvent,
  type Command,
  type DuelState,
  type Fighter,
  type HeroId,
  type Stance,
} from './types'

const HITSTOP: Record<'hit' | 'block' | 'parry' | 'guardbreak', number> = {
  hit: 56,
  block: 34,
  parry: 100,
  guardbreak: 84,
}

export function createFighter(id: Fighter['id'], hero: HeroId, x: number, z: number): Fighter {
  return {
    id,
    hero,
    health: MAX_HEALTH,
    stamina: MAX_STAMINA,
    stance: 'top',
    phase: 'idle',
    attack: null,
    attackDir: null,
    phaseTime: 0,
    swingId: 0,
    exhausted: false,
    exhaustTimer: 0,
    x,
    z,
    yaw: 0,
    roundsWon: 0,
    buffer: null,
    recoverFor: 0,
    dodgeX: 0,
    dodgeZ: 0,
    moveX: 0,
    moveZ: 0,
    lunged: false,
  }
}

export function createDuel(player: HeroId, ai: HeroId): DuelState {
  const a = createFighter('player', player, 0, -1.55)
  const b = createFighter('ai', ai, 0, 1.55)
  faceEachOther(a, b)
  return { fighters: [a, b], hitstop: 0, time: 0, arenaRadius: ARENA_RADIUS }
}

export function resetRound(state: DuelState): void {
  const [a, b] = state.fighters
  const next = createDuel(a.hero, b.hero)
  next.fighters[0].roundsWon = a.roundsWon
  next.fighters[1].roundsWon = b.roundsWon
  state.fighters = next.fighters
  state.hitstop = 0
  state.time = 0
}

export function fighterDistance(a: Fighter, b: Fighter): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

function faceEachOther(a: Fighter, b: Fighter): void {
  a.yaw = Math.atan2(b.x - a.x, b.z - a.z)
  b.yaw = Math.atan2(a.x - b.x, a.z - b.z)
}

function spend(f: Fighter, cost: number): void {
  if (f.stamina <= 0 && f.exhausted) return
  f.stamina = Math.max(0, f.stamina - cost)
  if (f.stamina <= 0) {
    f.exhausted = true
    f.exhaustTimer = EXHAUST_MS
  }
}

function scaledStartup(f: Fighter, kind: AttackKind): number {
  return ATTACKS[kind].startup * (f.exhausted ? EXHAUST_SLOW : 1)
}

function guardIsFree(f: Fighter): boolean {
  return f.phase === 'idle' || f.phase === 'recovery'
}

function tryStart(f: Fighter, action: ActionKind): boolean {
  if (f.phase === 'dead' || f.phase === 'execution' || f.phase === 'guardbroken' || f.phase === 'stagger') {
    return false
  }
  if (action === 'feint') {
    if (f.phase === 'startup' && f.attack === 'heavy') {
      const startup = scaledStartup(f, 'heavy')
      if (f.phaseTime < startup - 50) {
        f.stamina = Math.min(MAX_STAMINA, f.stamina + ATTACKS.heavy.stamina * FEINT_REFUND)
        f.phase = 'recovery'
        f.phaseTime = 0
        f.recoverFor = FEINT_RECOVERY_MS
        f.attack = null
        f.attackDir = null
        f.lunged = false
        return true
      }
    }
    return false
  }
  if (f.phase !== 'idle') return false
  if (action === 'dodge') {
    spend(f, DODGE_STAMINA)
    const forwardX = Math.sin(f.yaw)
    const forwardZ = Math.cos(f.yaw)
    const rightX = Math.cos(f.yaw)
    const rightZ = -Math.sin(f.yaw)
    let mx = f.moveX
    let mz = f.moveZ
    if (Math.hypot(mx, mz) < 0.2) {
      mx = 0
      mz = -1
    }
    const len = Math.hypot(mx, mz) || 1
    f.dodgeX = (rightX * (mx / len) + forwardX * (mz / len))
    f.dodgeZ = (rightZ * (mx / len) + forwardZ * (mz / len))
    f.phase = 'dodge'
    f.phaseTime = 0
    f.attack = null
    f.attackDir = null
    f.buffer = null
    return true
  }
  spend(f, ATTACKS[action].stamina)
  f.phase = 'startup'
  f.phaseTime = 0
  f.attack = action
  f.attackDir = f.stance
  f.swingId += 1
  f.lunged = false
  f.buffer = null
  return true
}

function absorb(f: Fighter, cmd: Command, frozen: boolean): void {
  if (cmd.stance && guardIsFree(f) && !frozen) f.stance = cmd.stance
  f.moveX = cmd.moveX
  f.moveZ = cmd.moveZ
  if (!cmd.action) return
  if (frozen || !tryStart(f, cmd.action)) {
    if (cmd.action !== 'feint') f.buffer = { action: cmd.action, age: 0 }
  }
}

function moveFighter(f: Fighter, dt: number): void {
  if (f.phase === 'dodge') {
    f.x += f.dodgeX * DODGE_SPEED * dt / 1000
    f.z += f.dodgeZ * DODGE_SPEED * dt / 1000
    return
  }
  if (f.phase !== 'idle') return
  const hero = HEROES[f.hero]
  const speed = hero.speed * (f.exhausted ? 0.55 : 1)
  const forwardX = Math.sin(f.yaw)
  const forwardZ = Math.cos(f.yaw)
  const rightX = Math.cos(f.yaw)
  const rightZ = -Math.sin(f.yaw)
  let mx = clamp(f.moveX, -1, 1)
  let mz = clamp(f.moveZ, -1, 1)
  const len = Math.hypot(mx, mz)
  if (len > 1) {
    mx /= len
    mz /= len
  }
  f.x += (rightX * mx + forwardX * mz) * speed * dt / 1000
  f.z += (rightZ * mx + forwardZ * mz) * speed * dt / 1000
}

interface StrikeTrip {
  index: 0 | 1
  attack: AttackKind
  direction: Stance
}

function advance(f: Fighter, dt: number): StrikeTrip | null {
  if (f.exhausted) {
    f.exhaustTimer -= dt
    if (f.exhaustTimer <= 0) {
      f.exhausted = false
      f.stamina = Math.max(f.stamina, 28)
    }
  } else if (f.phase === 'idle') {
    const regen = HEROES[f.hero].staminaRegen
    f.stamina = Math.min(MAX_STAMINA, f.stamina + (regen * dt) / 1000)
  }

  if (f.buffer) {
    f.buffer.age += dt
    if (f.buffer.age > BUFFER_MS) f.buffer = null
  }

  f.phaseTime += dt
  let strike: StrikeTrip | null = null

  if (f.phase === 'startup' && f.attack) {
    const startup = scaledStartup(f, f.attack)
    if (!f.lunged && f.phaseTime >= startup * 0.72) {
      f.lunged = true
      const dist = f.attack === 'heavy' ? 0.38 : f.attack === 'guardbreak' ? 0.16 : 0.18
      f.x += Math.sin(f.yaw) * dist
      f.z += Math.cos(f.yaw) * dist
    }
    if (f.phaseTime >= startup) {
      const overflow = f.phaseTime - startup
      const attack = f.attack
      const direction = f.attackDir ?? f.stance
      f.phase = 'active'
      f.phaseTime = overflow
      strike = { index: f.id === 'player' ? 0 : 1, attack, direction }
      if (overflow >= ATTACKS[attack].active) {
        f.phase = 'recovery'
        f.phaseTime = overflow - ATTACKS[attack].active
        f.recoverFor = ATTACKS[attack].recovery
      }
    }
  } else if (f.phase === 'active' && f.attack) {
    if (f.phaseTime >= ATTACKS[f.attack].active) {
      f.phase = 'recovery'
      f.phaseTime -= ATTACKS[f.attack].active
      f.recoverFor = ATTACKS[f.attack].recovery
    }
  } else if (f.phase === 'recovery') {
    if (f.phaseTime >= f.recoverFor) {
      f.phase = 'idle'
      f.phaseTime = 0
      f.attack = null
      f.attackDir = null
    }
  } else if (f.phase === 'dodge') {
    if (f.phaseTime >= DODGE_MS) {
      f.phase = 'idle'
      f.phaseTime = 0
    }
  } else if (f.phase === 'stagger' || f.phase === 'guardbroken') {
    const limit = f.phase === 'guardbroken' ? GUARD_BROKEN_MS : f.recoverFor
    if (f.phaseTime >= limit) {
      f.phase = 'idle'
      f.phaseTime = 0
      f.attack = null
    }
  }

  if (f.phase === 'idle' && f.buffer) {
    const action = f.buffer.action
    f.buffer = null
    tryStart(f, action)
  }

  return strike
}

function viewOf(f: Fighter): DefenderView {
  return {
    phase: f.phase,
    stance: f.stance,
    attack: f.attack,
    attackDir: f.attackDir,
    phaseTime: f.phaseTime,
    exhausted: f.exhausted,
    stamina: f.stamina,
    health: f.health,
  }
}

function applyResolved(state: DuelState, trip: StrikeTrip, outcome: StrikeOutcome): CombatEvent {
  const atk = state.fighters[trip.index]
  const def = state.fighters[trip.index === 0 ? 1 : 0]

  if (outcome.damage > 0) def.health = Math.max(0, def.health - outcome.damage)
  if (outcome.blockStamina > 0) spend(def, outcome.blockStamina)

  if (outcome.result === 'parry') {
    atk.phase = 'stagger'
    atk.phaseTime = 0
    atk.recoverFor = STAGGER_PARRY_MS
    atk.attack = null
    atk.attackDir = null
    atk.buffer = null
    def.phase = 'recovery'
    def.phaseTime = 0
    def.recoverFor = 180
    def.attack = null
    def.attackDir = null
    def.stamina = Math.min(MAX_STAMINA, def.stamina + 18)
    state.hitstop = Math.max(state.hitstop, HITSTOP.parry)
  } else if (outcome.result === 'block') {
    state.hitstop = Math.max(state.hitstop, HITSTOP.block)
    if (outcome.staggerAttacker) {
      atk.phase = 'stagger'
      atk.phaseTime = 0
      atk.recoverFor = STAGGER_HEAVY_BLOCK_MS
      atk.attack = null
      atk.attackDir = null
    }
  } else if (outcome.result === 'guardbreak') {
    state.hitstop = Math.max(state.hitstop, HITSTOP.guardbreak)
    if (!outcome.lethal) {
      def.phase = 'guardbroken'
      def.phaseTime = 0
      def.attack = null
      def.attackDir = null
      def.buffer = null
    }
  } else if (outcome.result === 'hit') {
    state.hitstop = Math.max(state.hitstop, trip.attack === 'heavy' ? 72 : HITSTOP.hit)
    if (!outcome.lethal && def.phase !== 'dead' && def.phase !== 'execution') {
      def.phase = 'stagger'
      def.phaseTime = 0
      def.recoverFor = trip.attack === 'heavy' ? 420 : 210
      def.attack = null
      def.attackDir = null
      def.buffer = null
    }
  }

  if (outcome.lethal) {
    def.health = 0
    def.buffer = null
    def.attack = null
    atk.roundsWon += 1
    if (outcome.execution) {
      def.phase = 'execution'
      atk.phase = 'execution'
      def.phaseTime = 0
      atk.phaseTime = 0
    } else {
      def.phase = 'dead'
    }
  }

  return {
    result: outcome.result,
    attacker: trip.index,
    defender: trip.index === 0 ? 1 : 0,
    damage: outcome.damage,
    attack: trip.attack,
    direction: trip.direction,
    lethal: outcome.lethal,
    execution: outcome.execution,
  }
}

function separate(a: Fighter, b: Fighter): void {
  let dx = b.x - a.x
  let dz = b.z - a.z
  let dist = Math.hypot(dx, dz)
  const min = BODY_RADIUS * 2
  if (dist < 0.0001) {
    dx = 0
    dz = 1
    dist = 1
  }
  if (dist < min) {
    const push = (min - dist) / 2
    a.x -= (dx / dist) * push
    a.z -= (dz / dist) * push
    b.x += (dx / dist) * push
    b.z += (dz / dist) * push
  }
}

function clampArena(f: Fighter, radius: number): void {
  const dist = Math.hypot(f.x, f.z)
  const max = radius - 0.45
  if (dist > max) {
    f.x = (f.x / dist) * max
    f.z = (f.z / dist) * max
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function frozenDuel(state: DuelState): boolean {
  return state.fighters.some((f) => f.phase === 'dead' || f.phase === 'execution')
}

export function stepDuel(state: DuelState, input: { player: Command; ai: Command }, dt: number): CombatEvent[] {
  if (frozenDuel(state)) return []
  const commands = [input.player, input.ai]
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - dt)
    for (let i = 0; i < 2; i += 1) absorb(state.fighters[i]!, commands[i] ?? IDLE_COMMAND, true)
    return []
  }

  state.time += dt
  const [a, b] = state.fighters
  faceEachOther(a, b)
  for (let i = 0; i < 2; i += 1) absorb(state.fighters[i]!, commands[i] ?? IDLE_COMMAND, false)
  for (const fighter of state.fighters) moveFighter(fighter, dt)

  const trips: StrikeTrip[] = []
  for (let i = 0; i < 2; i += 1) {
    const trip = advance(state.fighters[i]!, dt)
    if (trip) trips.push({ ...trip, index: i as 0 | 1 })
  }
  separate(state.fighters[0], state.fighters[1])
  for (const fighter of state.fighters) clampArena(fighter, state.arenaRadius)

  let resolved = trips.map((trip) => {
    const atk = state.fighters[trip.index]
    const def = state.fighters[trip.index === 0 ? 1 : 0]
    return {
      trip,
      outcome: resolveStrike({
        attack: trip.attack,
        direction: trip.direction,
        attackerHero: atk.hero,
        defender: viewOf(def),
        distance: fighterDistance(atk, def),
        range: HEROES[atk.hero].range,
        attackerRoundsWon: atk.roundsWon,
      }),
    }
  })
  if (resolved.some((item) => item.outcome.execution)) {
    resolved = resolved.filter((item) => item.outcome.execution)
  }

  const events = resolved.map((item) => applyResolved(state, item.trip, item.outcome))
  if (state.fighters[0].health <= 0 && state.fighters[1].health <= 0) {
    state.fighters[0].roundsWon = Math.max(0, state.fighters[0].roundsWon - 1)
    state.fighters[1].roundsWon = Math.max(0, state.fighters[1].roundsWon - 1)
    state.fighters[0].phase = 'dead'
    state.fighters[1].phase = 'dead'
    state.fighters[0].health = 0
    state.fighters[1].health = 0
  }
  return events
}

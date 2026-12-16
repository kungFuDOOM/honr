import { decide, initialMemory, type AiMemory } from '../ai/decide'
import { judgeRound } from '../combat/match'
import { createDuel, fighterDistance, resetRound, stepDuel } from '../combat/step'
import {
  ATTACKS,
  HEROES,
  IDLE_COMMAND,
  otherHero,
  type CombatEvent,
  type Command,
  type Difficulty,
  type DuelState,
  type HeroId,
} from '../combat/types'
import type { DebugApi, Snapshot } from '../debug'
import { Sfx } from '../audio/sfx'
import { bindControls, InputBus } from '../input/controls'
import type { Quality, ViewMode } from '../render/world'
import { World } from '../render/world'
import { emptyCard, mountUi, type Ui } from '../ui/interface'
import type { FighterCard, ScreenId } from '../ui/view'

const STEP = 1000 / 60

function loadQuality(): Quality {
  try {
    const saved = localStorage.getItem('title-tbd-quality')
    if (saved === 'low' || saved === 'high') return saved
  } catch {
    return window.innerWidth < 900 ? 'low' : 'high'
  }
  const coarse = window.matchMedia('(pointer: coarse)').matches
  return window.innerWidth < 900 || coarse ? 'low' : 'high'
}

export class Session {
  private screen: ScreenId = 'title'
  private quality: Quality
  private difficulty: Difficulty = 'normal'
  private picked: HeroId | null = null
  private duel: DuelState | null = null
  private lobby: DuelState
  private aiMemory: AiMemory = initialMemory()
  private round = 1
  private resolving: 'next' | 'match' | 'draw' | null = null
  private introT = 0
  private endT = 0
  private flourishT = 0
  private callout = ''
  private calloutKind = ''
  private calloutT = 0
  private banner = ''
  private shake = 0
  private flash = 0
  private hold = false
  private puppet = false
  private snap = false
  private queuedImpact: 'hit' | 'parry' | null = null
  private burstKind: 'hit' | 'parry' | 'block' | 'guardbreak' | null = null
  private acc = 0
  private last = 0
  private frames = 0
  private burstHero: HeroId | null = null
  private world: World
  private ui: Ui
  private bus = new InputBus()
  private sfx = new Sfx()
  private playerHero: HeroId = 'hoplite'
  private aiHero: HeroId = 'toa'
  readonly debug: DebugApi

  constructor(root: HTMLElement) {
    this.quality = loadQuality()
    this.world = new World(root)
    this.world.setQuality(this.quality)
    this.lobby = createDuel('hoplite', 'toa')
    this.lobby.fighters[0].stance = 'left'
    this.lobby.fighters[1].stance = 'right'
    this.lobby.fighters[0].x = -1.6
    this.lobby.fighters[1].x = 1.6
    this.lobby.fighters[0].z = 0
    this.lobby.fighters[1].z = 0
    this.ui = mountUi(root, this.bus, {
      enter: () => {
        this.sfx.play('ui')
        this.screen = 'select'
      },
      back: () => {
        this.sfx.play('ui')
        this.screen = 'title'
      },
      pick: (hero) => {
        this.sfx.play('ui')
        this.picked = hero
      },
      difficulty: (difficulty) => {
        this.sfx.play('ui')
        this.difficulty = difficulty
      },
      fight: () => this.startMatch(),
      rematch: () => this.startMatch(),
      change: () => {
        this.sfx.play('ui')
        this.hold = false
        this.puppet = false
        this.resolving = null
        this.screen = 'select'
      },
      quality: (quality) => {
        this.quality = quality
        this.world.setQuality(quality)
        try {
          localStorage.setItem('title-tbd-quality', quality)
        } catch {
          /* ignore private mode */
        }
        this.sfx.play('ui')
      },
    })
    bindControls(this.bus, this.world.canvas, () => this.screen)
    window.addEventListener('resize', () => {
      this.world.resize()
      this.ui.syncTouch()
    })
    const unlock = () => this.sfx.resume()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    document.body.dataset.screen = 'title'
    this.debug = {
      getSnapshot: () => this.snapshot(),
      startDuel: (difficulty = 'normal', hero = 'hoplite') => {
        this.difficulty = difficulty
        this.picked = hero
        this.startMatch()
        this.screen = 'fight'
        this.introT = 0
      },
      holdShowcase: () => this.holdShowcase(),
      showcaseImpact: (kind) => this.showcaseImpact(kind),
      primeOpenHit: () => this.primeOpenHit(),
      attack: (kind) => this.bus.action(kind),
    }
    window.__honr = this.debug
  }

  start(): void {
    this.last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(48, this.last === 0 ? 16 : now - this.last)
      this.last = now
      this.frames += 1
      this.tick(dt)
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  private snapshot(): Snapshot {
    const duel = this.duel
    return {
      screen: this.screen,
      frames: this.frames,
      playerHealth: duel?.fighters[0].health ?? 0,
      enemyHealth: duel?.fighters[1].health ?? 0,
      playerStance: duel?.fighters[0].stance ?? null,
      enemyStance: duel?.fighters[1].stance ?? null,
      playerRounds: duel?.fighters[0].roundsWon ?? 0,
      enemyRounds: duel?.fighters[1].roundsWon ?? 0,
      playerPhase: duel?.fighters[0].phase ?? 'idle',
      enemyPhase: duel?.fighters[1].phase ?? 'idle',
      callout: this.callout,
      quality: this.quality,
    }
  }

  private startMatch(): void {
    if (!this.picked) return
    this.playerHero = this.picked
    this.aiHero = otherHero(this.picked)
    this.duel = createDuel(this.playerHero, this.aiHero)
    this.round = 1
    this.aiMemory = initialMemory()
    this.resolving = null
    this.hold = false
    this.puppet = false
    this.screen = 'intro'
    this.introT = 900
    this.banner = 'Round 1'
    this.callout = ''
    this.calloutT = 0
    this.snap = true
    this.sfx.play('ui')
  }

  private holdShowcase(): void {
    if (!this.duel) {
      this.picked = this.picked ?? 'hoplite'
      this.startMatch()
    }
    const duel = this.duel
    if (!duel) return
    this.screen = 'fight'
    this.resolving = null
    this.hold = true
    this.puppet = true
    this.queuedImpact = null
    this.callout = ''
    this.calloutT = 0
    this.banner = ''
    this.flash = 0
    this.burstKind = null
    this.burstHero = null
    const [player, enemy] = duel.fighters
    player.x = 0
    player.z = -1.2
    enemy.x = 0.15
    enemy.z = 1.2
    player.phase = 'idle'
    enemy.phase = 'idle'
    player.attack = null
    enemy.attack = null
    player.stance = 'left'
    enemy.stance = 'right'
    player.health = 100
    enemy.health = 86
    player.stamina = 72
    enemy.stamina = 64
    player.exhausted = false
    enemy.exhausted = false
    player.roundsWon = 1
    enemy.roundsWon = 0
    this.round = 2
    this.snap = true
  }

  private showcaseImpact(kind: 'hit' | 'parry'): void {
    this.holdShowcase()
    const duel = this.duel
    if (!duel) return
    this.hold = false
    const [player, enemy] = duel.fighters
    player.health = 100
    enemy.health = 80
    player.stamina = 100
    enemy.stamina = 100
    player.phase = 'startup'
    player.attack = 'heavy'
    player.attackDir = 'left'
    player.stance = 'left'
    player.phaseTime = ATTACKS.heavy.startup - 12
    player.swingId = 5
    player.lunged = true
    duel.hitstop = 0
    if (kind === 'parry') {
      enemy.phase = 'startup'
      enemy.attack = 'heavy'
      enemy.attackDir = 'left'
      enemy.stance = 'left'
      enemy.phaseTime = 160
      enemy.swingId = 4
    } else {
      enemy.phase = 'idle'
      enemy.attack = null
      enemy.attackDir = null
      enemy.stance = 'top'
      enemy.phaseTime = 0
    }
    this.queuedImpact = kind
  }

  private primeOpenHit(): void {
    const duel = this.duel
    if (!duel) return
    this.puppet = true
    this.hold = false
    this.resolving = null
    this.screen = 'fight'
    const [player, enemy] = duel.fighters
    player.x = 0
    player.z = -0.85
    enemy.x = 0
    enemy.z = 0.85
    player.phase = 'idle'
    enemy.phase = 'idle'
    player.attack = null
    enemy.attack = null
    player.attackDir = null
    enemy.attackDir = null
    player.stance = 'left'
    enemy.stance = 'top'
    player.health = 100
    enemy.health = 100
    player.stamina = 100
    enemy.stamina = 100
    player.exhausted = false
    enemy.exhausted = false
    player.exhaustTimer = 0
    enemy.exhaustTimer = 0
    player.buffer = null
    enemy.buffer = null
    player.roundsWon = 0
    enemy.roundsWon = 0
    duel.hitstop = 0
  }

  private tick(dt: number): void {
    if (this.screen === 'intro' && !this.hold) {
      this.introT -= dt
      if (this.introT <= 0) {
        this.screen = 'fight'
        this.banner = ''
      }
    }
    if ((this.resolving === 'next' || this.resolving === 'draw') && !this.hold) {
      this.endT -= dt
      if (this.endT <= 0 && this.duel) {
        resetRound(this.duel)
        this.aiMemory = initialMemory()
        this.round += 1
        this.resolving = null
        this.screen = 'intro'
        this.introT = 900
        this.banner = `Round ${this.round}`
        this.snap = true
      }
    }
    if (this.resolving === 'match' && this.screen === 'fight' && !this.hold) {
      this.flourishT -= dt
      if (this.flourishT <= 0) this.screen = 'matchEnd'
    }

    const duel = this.duel
    if (duel && this.queuedImpact && !this.hold) {
      const events = stepDuel(duel, { player: IDLE_COMMAND, ai: IDLE_COMMAND }, 16)
      this.noteEvents(events)
      this.queuedImpact = null
      this.hold = true
      this.snap = true
      const result = events[0]?.result
      if (result === 'hit' || result === 'parry' || result === 'block' || result === 'guardbreak') {
        this.burstKind = result
      }
    } else if (duel && this.screen === 'fight' && !this.hold && !this.resolving) {
      const input = this.bus.consume()
      const playerCmd: Command = {
        moveX: input.moveX,
        moveZ: input.moveZ,
        stance: input.stance,
        action: input.actions[0] ?? null,
      }
      this.acc += dt
      let guard = 0
      while (this.acc >= STEP && guard < 4) {
        guard += 1
        this.acc -= STEP
        const aiCmd = this.aiCommand(STEP)
        const swing = duel.fighters[0].swingId
        const aiSwing = duel.fighters[1].swingId
        const phase = duel.fighters[0].phase
        const events = stepDuel(duel, { player: playerCmd, ai: aiCmd }, STEP)
        if (duel.fighters[0].swingId !== swing || duel.fighters[1].swingId !== aiSwing) this.sfx.play('swing')
        if (phase !== 'dodge' && duel.fighters[0].phase === 'dodge') this.sfx.play('dodge')
        if (playerCmd.action === 'feint' && duel.fighters[0].phase === 'recovery') this.sfx.play('feint')
        playerCmd.action = null
        this.noteEvents(events)
        this.finishRound()
      }
    } else {
      this.bus.consume()
      this.acc = 0
    }

    if (!this.hold) {
      this.shake *= Math.exp(-4 * dt / 1000)
      this.flash *= Math.exp(-7 * dt / 1000)
      if (this.calloutT > 0) {
        this.calloutT -= dt
        if (this.calloutT <= 0) this.callout = ''
      }
    }

    const useLobby = this.screen === 'title' || this.screen === 'select'
    const mode: ViewMode = this.resolving === 'match' ? 'execution' : useLobby ? 'lobby' : 'fight'
    const shown = useLobby ? this.lobby : (duel ?? this.lobby)
    this.world.sync({
      mode,
      fighters: shown.fighters,
      shake: this.shake,
      snap: this.snap,
      time: performance.now(),
      dt,
    })
    this.snap = false
    if (this.burstKind && this.burstHero) {
      this.world.burstAt(this.burstHero, this.burstKind)
      this.burstKind = null
      this.burstHero = null
    }
    this.world.draw()
    this.ui.update(this.viewOf())
  }

  private aiCommand(dt: number): Command {
    const duel = this.duel
    if (!duel || this.puppet) return IDLE_COMMAND
    const decision = decide({
      self: duel.fighters[1],
      foe: duel.fighters[0],
      difficulty: this.difficulty,
      distance: fighterDistance(duel.fighters[0], duel.fighters[1]),
    }, this.aiMemory, dt, Math.random)
    this.aiMemory = decision.memory
    return decision.command
  }

  private noteEvents(events: CombatEvent[]): void {
    for (const event of events) {
      if (event.result === 'whiff' || event.result === 'dodge') continue
      this.calloutKind = event.result
      this.calloutT = event.execution ? 1800 : 560
      this.markBurst(event)
      switch (event.result) {
        case 'hit':
          this.callout = event.execution ? 'EXECUTION' : 'HIT'
          this.shake = Math.max(this.shake, event.attack === 'heavy' ? 0.26 : 0.16)
          this.flash = Math.max(this.flash, 0.22)
          this.sfx.play(event.attack === 'heavy' ? 'heavy' : 'hit')
          break
        case 'block':
          this.callout = 'BLOCK'
          this.shake = Math.max(this.shake, 0.08)
          this.sfx.play('block')
          break
        case 'parry':
          this.callout = 'PARRY'
          this.shake = Math.max(this.shake, 0.3)
          this.flash = Math.max(this.flash, 0.28)
          this.sfx.play('parry')
          break
        case 'guardbreak':
          this.callout = 'GUARD BREAK'
          this.shake = Math.max(this.shake, 0.22)
          this.sfx.play('break')
          break
        default: {
          const leftover: never = event.result
          void leftover
        }
      }
      if (event.lethal && !event.execution) this.sfx.play('ko')
      if (event.execution) this.sfx.play('exec')
    }
  }

  private markBurst(event: CombatEvent): void {
    if (this.burstKind || !this.duel) return
    if (event.result === 'whiff' || event.result === 'dodge') return
    this.burstKind = event.result
    this.burstHero = this.duel.fighters[event.attacker].hero
  }

  private finishRound(): void {
    const duel = this.duel
    if (!duel || this.resolving) return
    const call = judgeRound(
      duel.fighters[0].roundsWon,
      duel.fighters[1].roundsWon,
      duel.fighters[0].health,
      duel.fighters[1].health,
    )
    if (call === 'fight') return
    this.resolving = call === 'match' ? 'match' : call
    if (call === 'match') {
      this.flourishT = 2100
      this.banner = ''
      this.snap = true
      return
    }
    const winner = duel.fighters[0].health > 0 ? HEROES[this.playerHero].name : HEROES[this.aiHero].name
    this.banner = call === 'draw' ? 'Draw' : `${winner} takes the round`
    this.screen = 'roundEnd'
    this.endT = 1400
  }

  private card(index: 0 | 1): FighterCard {
    const duel = this.duel
    if (!duel) return emptyCard()
    const fighter = duel.fighters[index]
    return {
      name: HEROES[fighter.hero].name,
      health: fighter.health,
      stamina: fighter.stamina,
      stance: fighter.stance,
      rounds: fighter.roundsWon,
      broken: fighter.phase === 'guardbroken',
      exhausted: fighter.exhausted,
    }
  }

  private viewOf() {
    const duel = this.duel
    const victory = (duel?.fighters[0].roundsWon ?? 0) >= 2
    const score = duel
      ? `${HEROES[duel.fighters[0].hero].name} ${duel.fighters[0].roundsWon}  —  ${duel.fighters[1].roundsWon} ${HEROES[duel.fighters[1].hero].name}`
      : ''
    const roundLabel = this.screen === 'title' || this.screen === 'select'
      ? ''
      : `Round ${this.round} · ${this.difficulty}`
    return {
      screen: this.screen,
      quality: this.quality,
      difficulty: this.difficulty,
      picked: this.picked,
      roundLabel,
      callout: this.callout,
      calloutKind: this.calloutKind,
      banner: this.banner,
      showBanner: this.screen === 'intro' || this.screen === 'roundEnd',
      matchTitle: victory ? 'Victory' : 'Defeat',
      matchScore: score,
      flash: this.flash,
      player: this.card(0),
      enemy: this.card(1),
    }
  }
}

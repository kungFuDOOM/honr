import { FACTIONS, ROSTER, type ActionKind, type Difficulty, type Stance } from '../combat/types'
import { bindActionButton, bindJoystick, bindStanceControl, type InputBus } from '../input/controls'
import type { Quality } from '../render/world'
import type { FighterCard, UiHooks, UiView } from './view'

const EMPTY: FighterCard = {
  name: '',
  health: 100,
  stamina: 100,
  stance: 'top',
  rounds: 0,
  broken: false,
  exhausted: false,
}

export interface Ui {
  update(view: UiView): void
  syncTouch(): void
}

export function mountUi(root: HTMLElement, bus: InputBus, hooks: UiHooks): Ui {
  const ui = document.createElement('div')
  ui.id = 'ui'
  ui.innerHTML = `
    <div id="vignette"></div>
    <div id="flash"></div>
    <section id="title" class="screen" data-testid="title-screen">
      <div class="panel">
        <p class="eyebrow">Stance duel</p>
        <h1>TITLE TBD</h1>
        <p class="lede">Lock on, set your guard, and break a rival's stance.</p>
        <div class="row">
          <button type="button" data-testid="enter">Enter the Arena</button>
        </div>
        <div class="row" data-testid="quality">
          <button type="button" data-quality="low">Low</button>
          <button type="button" data-quality="high">High</button>
        </div>
        <p class="hint">WASD move · mouse or Q E R guard · left click light · right click heavy · F break · Space dodge · C feint</p>
      </div>
    </section>
    <section id="select" class="screen" data-testid="select-screen">
      <div class="panel wide-panel">
        <p class="eyebrow">Choose a fighter</p>
        <div class="roster" data-testid="roster"></div>
        <div class="row" data-testid="difficulty">
          <button type="button" data-diff="easy">Easy</button>
          <button type="button" data-diff="normal">Normal</button>
          <button type="button" data-diff="hard">Hard</button>
        </div>
        <div class="row">
          <button type="button" data-testid="back">Back</button>
          <button type="button" data-testid="fight" disabled>Start Duel</button>
        </div>
      </div>
    </section>
    <div id="fight" data-testid="fight-hud">
      <div class="meta" data-testid="round-label">Round 1</div>
      <div class="hud-grid">
        <div class="card player">
          <div class="who"><span data-testid="player-name"></span><span class="pips" data-testid="player-score"></span></div>
          <div class="track"><i data-testid="player-health"></i></div>
          <div class="track stamina"><i data-testid="player-stamina"></i></div>
          <div class="stance-row" data-testid="player-stance">
            <button type="button" data-dir="left">Left</button>
            <button type="button" data-dir="top">High</button>
            <button type="button" data-dir="right">Right</button>
          </div>
          <div class="tag" data-testid="player-status"></div>
        </div>
        <div class="card enemy">
          <div class="who"><span data-testid="enemy-name"></span><span class="pips" data-testid="enemy-score"></span></div>
          <div class="track"><i data-testid="enemy-health"></i></div>
          <div class="track stamina"><i data-testid="enemy-stamina"></i></div>
          <div class="stance-row" data-testid="enemy-stance">
            <span data-dir="left">Left</span>
            <span data-dir="top">High</span>
            <span data-dir="right">Right</span>
          </div>
          <div class="tag" data-testid="enemy-status"></div>
        </div>
      </div>
      <div class="callout" data-testid="callout"></div>
      <div class="banner" data-testid="round-banner"></div>
      <div id="touch" data-testid="touch-controls">
        <div id="stick" data-testid="joystick"><div class="knob"></div></div>
        <div class="actions">
          <button type="button" data-act="light">Light</button>
          <button type="button" data-act="heavy">Heavy</button>
          <button type="button" data-act="guardbreak">Break</button>
          <button type="button" data-act="dodge">Dodge</button>
          <button type="button" data-act="feint">Feint</button>
        </div>
      </div>
    </div>
    <section id="match" class="screen" data-testid="match-screen">
      <div class="panel">
        <p class="eyebrow">Best of three</p>
        <h2 data-testid="match-result">Victory</h2>
        <p data-testid="match-score"></p>
        <div class="row">
          <button type="button" data-testid="rematch">Rematch</button>
          <button type="button" data-testid="change-fighter">Change Fighter</button>
        </div>
      </div>
    </section>
  `
  root.appendChild(ui)

  const roster = ui.querySelector('[data-testid="roster"]') as HTMLElement
  for (const faction of FACTIONS) {
    const card = document.createElement('article')
    card.className = 'faction'
    card.dataset.faction = faction.id
    card.style.borderTop = `4px solid ${faction.accent}`
    const title = document.createElement('h3')
    title.textContent = faction.name
    title.style.color = faction.accent
    card.appendChild(title)
    for (const slot of ROSTER.filter((entry) => entry.faction === faction.id)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.role = slot.role
      const name = document.createElement('span')
      name.textContent = slot.label
      const lock = document.createElement('span')
      lock.className = 'lock'
      if (slot.hero) {
        const hero = slot.hero
        button.dataset.hero = hero
        lock.textContent = 'Ready'
        button.addEventListener('click', () => {
          hooks.pick(hero)
          fightButton.disabled = false
        })
      } else {
        button.disabled = true
        lock.textContent = 'Locked'
      }
      button.append(name, lock)
      card.appendChild(button)
    }
    roster.appendChild(card)
  }

  const press = (selector: string, run: () => void) => {
    const node = ui.querySelector(selector)
    node?.addEventListener('click', run)
  }
  press('[data-testid="enter"]', hooks.enter)
  press('[data-testid="back"]', hooks.back)
  press('[data-testid="fight"]', hooks.fight)
  press('[data-testid="rematch"]', hooks.rematch)
  press('[data-testid="change-fighter"]', hooks.change)
  ui.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((button) => {
    button.addEventListener('click', () => hooks.quality(button.dataset.quality as Quality))
  })
  ui.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((button) => {
    button.addEventListener('click', () => hooks.difficulty(button.dataset.diff as Difficulty))
  })

  const playerStance = ui.querySelector('[data-testid="player-stance"]') as HTMLElement
  playerStance.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((button) => {
    bindStanceControl(button, bus, button.dataset.dir as Stance)
  })
  ui.querySelectorAll<HTMLButtonElement>('#touch [data-act]').forEach((button) => {
    const kind = button.dataset.act as ActionKind
    bindActionButton(button, bus, kind)
  })
  const stick = ui.querySelector('#stick') as HTMLElement
  const knob = stick.querySelector('.knob') as HTMLElement
  bindJoystick(bus, stick, knob)

  const flash = ui.querySelector('#flash') as HTMLElement
  const fightButton = ui.querySelector('[data-testid="fight"]') as HTMLButtonElement
  document.body.dataset.screen = 'title'

  const syncTouch = () => {
    const narrow = window.innerWidth <= 560 || (window.innerWidth <= 920 && window.innerHeight <= 520)
    const coarse = window.matchMedia('(pointer: coarse)').matches
    document.body.classList.toggle('touch-ui', narrow || coarse)
  }
  syncTouch()

  return {
    syncTouch,
    update(view) {
      document.body.dataset.screen = view.screen
      flash.style.opacity = String(Math.max(0, Math.min(0.45, view.flash)))
      ui.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.quality === view.quality))
      })
      ui.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.diff === view.difficulty))
      })
      ui.querySelectorAll<HTMLButtonElement>('[data-hero]').forEach((button) => {
        button.classList.toggle('is-picked', button.dataset.hero === view.picked)
      })
      fightButton.disabled = view.picked === null
      paintFighter(ui, 'player', view.player)
      paintFighter(ui, 'enemy', view.enemy)
      const label = ui.querySelector('[data-testid="round-label"]') as HTMLElement
      label.textContent = view.roundLabel
      const callout = ui.querySelector('[data-testid="callout"]') as HTMLElement
      callout.textContent = view.callout
      callout.dataset.kind = view.calloutKind
      const banner = ui.querySelector('[data-testid="round-banner"]') as HTMLElement
      banner.textContent = view.banner
      banner.toggleAttribute('hidden', !view.showBanner)
      const result = ui.querySelector('[data-testid="match-result"]') as HTMLElement
      result.textContent = view.matchTitle
      const score = ui.querySelector('[data-testid="match-score"]') as HTMLElement
      score.textContent = view.matchScore
    },
  }
}

function paintFighter(root: ParentNode, who: 'player' | 'enemy', card: FighterCard): void {
  const name = root.querySelector(`[data-testid="${who}-name"]`) as HTMLElement
  const score = root.querySelector(`[data-testid="${who}-score"]`) as HTMLElement
  const health = root.querySelector(`[data-testid="${who}-health"]`) as HTMLElement
  const stamina = root.querySelector(`[data-testid="${who}-stamina"]`) as HTMLElement
  const stance = root.querySelector(`[data-testid="${who}-stance"]`) as HTMLElement
  const status = root.querySelector(`[data-testid="${who}-status"]`) as HTMLElement
  name.textContent = card.name
  score.textContent = pips(card.rounds)
  health.style.transform = `scaleX(${Math.max(0, card.health) / 100})`
  stamina.style.transform = `scaleX(${Math.max(0, card.stamina) / 100})`
  stamina.parentElement?.classList.toggle('winded', card.exhausted)
  stance.classList.toggle('is-broken', card.broken)
  stance.querySelectorAll<HTMLElement>('[data-dir]').forEach((node) => {
    node.classList.toggle('is-on', node.dataset.dir === card.stance)
  })
  status.textContent = card.exhausted ? 'Winded' : card.broken ? 'Open' : ''
}

function pips(rounds: number): string {
  return `${rounds > 0 ? '●' : '○'} ${rounds > 1 ? '●' : '○'}`
}

export function emptyCard(): FighterCard {
  return { ...EMPTY }
}

import type { ActionKind, Stance } from '../combat/types'

export interface FrameInput {
  moveX: number
  moveZ: number
  stance: Stance | null
  actions: ActionKind[]
}

export class InputBus {
  moveX = 0
  moveZ = 0
  stance: Stance | null = null
  stick = false
  private actions: ActionKind[] = []

  action(kind: ActionKind): void {
    this.actions.push(kind)
  }

  setStance(stance: Stance): void {
    this.stance = stance
  }

  consume(): FrameInput {
    const actions = this.actions.splice(0, this.actions.length)
    return { moveX: this.moveX, moveZ: this.moveZ, stance: this.stance, actions }
  }
}

function stanceFromKeys(code: string): Stance | null {
  switch (code) {
    case 'KeyQ':
    case 'ArrowLeft':
      return 'left'
    case 'KeyE':
    case 'ArrowUp':
      return 'top'
    case 'KeyR':
    case 'ArrowRight':
      return 'right'
    default:
      return null
  }
}

function actionFromKeys(code: string): ActionKind | null {
  switch (code) {
    case 'KeyF':
      return 'guardbreak'
    case 'Space':
      return 'dodge'
    case 'KeyC':
      return 'feint'
    default:
      return null
  }
}

export function bindControls(bus: InputBus, canvas: HTMLCanvasElement, screen: () => string): () => void {
  const held = new Set<string>()

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return
    held.add(event.code)
    const fighting = screen() === 'fight'
    if (fighting && (event.code === 'Space' || event.code.startsWith('Arrow'))) event.preventDefault()
    if (!fighting) return
    const stance = stanceFromKeys(event.code)
    if (stance) bus.setStance(stance)
    const action = actionFromKeys(event.code)
    if (action) bus.action(action)
  }

  const onKeyUp = (event: KeyboardEvent) => {
    held.delete(event.code)
  }

  const pollKeys = () => {
    if (bus.stick) return
    const left = held.has('KeyA') ? 1 : 0
    const right = held.has('KeyD') ? 1 : 0
    const up = held.has('KeyW') ? 1 : 0
    const down = held.has('KeyS') ? 1 : 0
    bus.moveX = right - left
    bus.moveZ = up - down
  }

  const onPointerMove = (event: PointerEvent) => {
    if (screen() !== 'fight') return
    if (document.body.classList.contains('touch-ui')) return
    if (event.target instanceof Element && event.target.closest('button')) return
    const x = event.clientX
    const y = event.clientY
    if (y < window.innerHeight * 0.36) bus.setStance('top')
    else if (x < window.innerWidth * 0.5) bus.setStance('left')
    else bus.setStance('right')
  }

  const onMouseDown = (event: MouseEvent) => {
    if (screen() !== 'fight') return
    if (event.target !== canvas) return
    if (event.button === 0) bus.action('light')
    if (event.button === 2) bus.action('heavy')
  }

  const onContext = (event: Event) => {
    event.preventDefault()
  }

  const blockGesture = (event: Event) => {
    event.preventDefault()
  }

  const onTouchMove = (event: TouchEvent) => {
    if (event.touches.length > 1) event.preventDefault()
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('contextmenu', onContext)
  document.addEventListener('gesturestart', blockGesture)
  document.addEventListener('touchmove', onTouchMove, { passive: false })

  const poll = window.setInterval(pollKeys, 16)

  return () => {
    window.clearInterval(poll)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('mousedown', onMouseDown)
    window.removeEventListener('contextmenu', onContext)
    document.removeEventListener('gesturestart', blockGesture)
    document.removeEventListener('touchmove', onTouchMove)
  }
}

export function bindJoystick(bus: InputBus, stick: HTMLElement, knob: HTMLElement): void {
  const radius = 46
  let pointer = -1

  const end = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    pointer = -1
    bus.stick = false
    bus.moveX = 0
    bus.moveZ = 0
    knob.style.transform = 'translate(-50%, -50%)'
    if (stick.hasPointerCapture(event.pointerId)) stick.releasePointerCapture(event.pointerId)
  }

  stick.addEventListener('pointerdown', (event) => {
    pointer = event.pointerId
    bus.stick = true
    stick.setPointerCapture(event.pointerId)
    event.preventDefault()
  })
  stick.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return
    const rect = stick.getBoundingClientRect()
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const len = Math.hypot(dx, dy) || 1
    const scale = Math.min(radius, len) / len
    const cx = dx * scale
    const cy = dy * scale
    knob.style.transform = `translate(calc(-50% + ${cx}px), calc(-50% + ${cy}px))`
    bus.moveX = cx / radius
    bus.moveZ = -cy / radius
  })
  stick.addEventListener('pointerup', end)
  stick.addEventListener('pointercancel', end)
}

export function bindActionButton(button: HTMLElement, bus: InputBus, kind: ActionKind): void {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    event.stopPropagation()
    bus.action(kind)
  })
}

export function bindStanceControl(button: HTMLElement, bus: InputBus, stance: Stance): void {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    event.stopPropagation()
    bus.setStance(stance)
  })
}

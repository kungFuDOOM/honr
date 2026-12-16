import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  Object3D,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three'
import { ATTACKS, type AttackKind, type Fighter, type HeroId, type Stance } from '../combat/types'
import type { Palette } from './materials'

export interface Pose {
  hipsX: number
  hipsZ: number
  hipsDrop: number
  torsoX: number
  torsoY: number
  torsoZ: number
  headX: number
  headY: number
  armLX: number
  armLY: number
  armLZ: number
  armRX: number
  armRY: number
  armRZ: number
  foreLX: number
  foreRX: number
  thighLX: number
  thighRX: number
  shinLX: number
  shinRX: number
  weaponX: number
  weaponZ: number
  shieldX: number
  shieldZ: number
}

const POSE_KEYS: (keyof Pose)[] = [
  'hipsX', 'hipsZ', 'hipsDrop', 'torsoX', 'torsoY', 'torsoZ', 'headX', 'headY',
  'armLX', 'armLY', 'armLZ', 'armRX', 'armRY', 'armRZ', 'foreLX', 'foreRX',
  'thighLX', 'thighRX', 'shinLX', 'shinRX', 'weaponX', 'weaponZ', 'shieldX', 'shieldZ',
]

export function blankPose(): Pose {
  return {
    hipsX: 0, hipsZ: 0, hipsDrop: 0,
    torsoX: 0, torsoY: 0, torsoZ: 0,
    headX: 0, headY: 0,
    armLX: -0.85, armLY: 0.15, armLZ: 0.55,
    armRX: -1.15, armRY: -0.1, armRZ: -0.4,
    foreLX: -0.35, foreRX: -0.55,
    thighLX: -0.16, thighRX: 0.1,
    shinLX: 0.28, shinRX: 0.2,
    weaponX: 0.35, weaponZ: 0,
    shieldX: 0, shieldZ: 0.15,
  }
}

export interface Rig {
  hero: HeroId
  root: Group
  hips: Group
  torso: Group
  head: Group
  armL: Group
  armR: Group
  foreL: Group
  foreR: Group
  thighL: Group
  thighR: Group
  shinL: Group
  shinR: Group
  weapon: Group
  shield: Group | null
  tip: Object3D
  pose: Pose
  scratch: Pose
}

function piece(geo: BufferGeometry, material: Material, parent: Object3D, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geo, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function limb(parent: Object3D, x: number, y: number, z: number): Group {
  const group = new Group()
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

export function buildFighter(hero: HeroId, palette: Palette): Rig {
  const root = new Group()
  const hips = limb(root, 0, 0.82, 0)
  const torso = limb(hips, 0, 0.16, 0)
  const head = limb(torso, 0, 0.46, 0)
  const armL = limb(torso, -0.28, 0.3, 0)
  const armR = limb(torso, 0.28, 0.3, 0)
  const foreL = limb(armL, 0, -0.32, 0)
  const foreR = limb(armR, 0, -0.32, 0)
  const thighL = limb(hips, -0.12, -0.02, 0)
  const thighR = limb(hips, 0.12, -0.02, 0)
  const shinL = limb(thighL, 0, -0.4, 0)
  const shinR = limb(thighR, 0, -0.4, 0)
  const weapon = new Group()
  foreR.add(weapon)
  weapon.position.set(0, -0.28, 0.04)
  const tip = new Object3D()
  weapon.add(tip)

  const leg = hero === 'hoplite' ? palette.skinLight : palette.skinDeep
  const arm = hero === 'hoplite' ? palette.skinLight : palette.skinDeep
  piece(new BoxGeometry(0.14, 0.4, 0.14), leg, thighL, 0, -0.2, 0)
  piece(new BoxGeometry(0.14, 0.4, 0.14), leg, thighR, 0, -0.2, 0)
  piece(new BoxGeometry(0.12, 0.38, 0.12), hero === 'hoplite' ? palette.bronzeDark : leg, shinL, 0, -0.18, 0)
  piece(new BoxGeometry(0.12, 0.38, 0.12), hero === 'hoplite' ? palette.bronzeDark : leg, shinR, 0, -0.18, 0)
  piece(new BoxGeometry(0.14, 0.06, 0.24), palette.leather, shinL, 0, -0.36, 0.04)
  piece(new BoxGeometry(0.14, 0.06, 0.24), palette.leather, shinR, 0, -0.36, 0.04)
  piece(new BoxGeometry(0.12, 0.32, 0.12), arm, armL, 0, -0.16, 0)
  piece(new BoxGeometry(0.12, 0.32, 0.12), arm, armR, 0, -0.16, 0)
  piece(new BoxGeometry(0.1, 0.28, 0.1), arm, foreL, 0, -0.14, 0)
  piece(new BoxGeometry(0.1, 0.28, 0.1), arm, foreR, 0, -0.14, 0)

  let shield: Group | null = null
  if (hero === 'hoplite') buildHoplite(palette, hips, torso, head, weapon, tip)
  else buildToa(palette, hips, torso, head, weapon, tip)

  if (hero === 'hoplite') {
    shield = new Group()
    foreL.add(shield)
    shield.position.set(-0.02, -0.16, 0.1)
    const disc = piece(new CylinderGeometry(0.46, 0.46, 0.12, 10), palette.shieldFace, shield, 0, 0, 0)
    disc.rotation.x = Math.PI / 2
    const rim = piece(new CylinderGeometry(0.48, 0.48, 0.08, 12, 1, true), palette.bronze, shield, 0, 0, 0)
    rim.rotation.x = Math.PI / 2
    piece(new SphereGeometry(0.09, 8, 6), palette.gold, shield, 0, 0, 0.06)
  }

  const pose = blankPose()
  return {
    hero, root, hips, torso, head, armL, armR, foreL, foreR, thighL, thighR, shinL, shinR,
    weapon, shield, tip, pose, scratch: blankPose(),
  }
}

function buildHoplite(
  palette: Palette,
  hips: Group,
  torso: Group,
  head: Group,
  weapon: Group,
  tip: Object3D,
): void {
  piece(new BoxGeometry(0.36, 0.2, 0.22), palette.clothRed, hips, 0, 0.02, 0)
  piece(new BoxGeometry(0.4, 0.16, 0.24), palette.leather, hips, 0, -0.08, 0)
  piece(new BoxGeometry(0.46, 0.38, 0.26), palette.bronze, torso, 0, 0.16, 0)
  piece(new BoxGeometry(0.34, 0.5, 0.08), palette.clothRed, torso, 0, 0.12, 0.16)
  piece(new BoxGeometry(0.4, 0.08, 0.28), palette.gold, torso, 0, -0.02, 0)
  piece(new SphereGeometry(0.16, 8, 6), palette.bronze, torso, -0.28, 0.32, 0)
  piece(new SphereGeometry(0.16, 8, 6), palette.bronze, torso, 0.28, 0.32, 0)
  piece(new SphereGeometry(0.16, 8, 6), palette.bronze, head, 0, 0.02, 0)
  const crest = piece(new BoxGeometry(0.07, 0.36, 0.28), palette.clothRed, head, 0, 0.24, 0)
  crest.castShadow = true
  piece(new BoxGeometry(0.12, 0.045, 0.05), palette.dark, head, 0, 0.02, 0.14)
  const shaft = piece(new CylinderGeometry(0.035, 0.04, 2.15, 6), palette.wood, weapon, 0, 1.05, 0)
  shaft.castShadow = true
  const point = piece(new ConeGeometry(0.07, 0.28, 6), palette.bronze, weapon, 0, 2.2, 0)
  point.castShadow = true
  weapon.rotation.x = Math.PI / 2
  tip.position.set(0, 2.3, 0)
}

function buildToa(palette: Palette, hips: Group, torso: Group, head: Group, weapon: Group, tip: Object3D): void {
  piece(new BoxGeometry(0.38, 0.18, 0.24), palette.leather, hips, 0, 0.02, 0)
  const skirt = piece(new ConeGeometry(0.42, 0.48, 8), palette.bone, hips, 0, -0.28, 0)
  skirt.castShadow = true
  for (let i = 0; i < 4; i += 1) {
    const strip = piece(new BoxGeometry(0.06, 0.42, 0.03), palette.clothGreen, hips, -0.18 + i * 0.12, -0.32, 0.16)
    strip.rotation.x = 0.25
  }
  piece(new BoxGeometry(0.5, 0.36, 0.26), palette.skinDeep, torso, 0, 0.18, 0)
  piece(new BoxGeometry(0.42, 0.46, 0.08), palette.clothGreen, torso, 0, 0.16, 0.16)
  piece(new BoxGeometry(0.46, 0.08, 0.08), palette.ochre, torso, 0, 0.22, 0.14)
  piece(new SphereGeometry(0.15, 8, 6), palette.skinDeep, head, 0, 0.02, 0)
  piece(new BoxGeometry(0.16, 0.05, 0.06), palette.ochre, head, 0, 0.04, 0.13)
  piece(new SphereGeometry(0.1, 8, 6), palette.woodDark, head, 0, 0.22, 0)
  const feather = piece(new BoxGeometry(0.04, 0.28, 0.1), palette.feather, head, 0.08, 0.38, 0)
  feather.rotation.z = -0.3
  const shaft = piece(new CylinderGeometry(0.045, 0.045, 1.85, 6), palette.woodDark, weapon, 0, 0.7, 0)
  shaft.castShadow = true
  const tongue = piece(new BoxGeometry(0.14, 0.42, 0.05), palette.bone, weapon, 0, 1.78, 0)
  tongue.castShadow = true
  piece(new BoxGeometry(0.1, 0.16, 0.08), palette.ochre, weapon, 0, -0.15, 0)
  weapon.rotation.x = Math.PI / 2.35
  weapon.rotation.z = -0.15
  tip.position.set(0, 2.0, 0)
}

function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function swingAmount(fighter: Fighter): number | null {
  if (!fighter.attack) return null
  if (fighter.phase !== 'startup' && fighter.phase !== 'active' && fighter.phase !== 'recovery') return null
  const profile = ATTACKS[fighter.attack]
  const startup = profile.startup * (fighter.exhausted ? 1.45 : 1)
  if (fighter.phase === 'startup') {
    const u = fighter.phaseTime / startup
    if (u < 0.68) return -smooth(u / 0.68)
    return lerp(-1, 0.95, smooth((u - 0.68) / 0.32))
  }
  if (fighter.phase === 'active') {
    const u = Math.max(0, Math.min(1, fighter.phaseTime / profile.active))
    return lerp(0.95, 1.3, u)
  }
  const u = Math.max(0, Math.min(1, fighter.phaseTime / Math.max(1, fighter.recoverFor)))
  if (u < 0.35) return lerp(1.3, 1.5, u / 0.35)
  return lerp(1.5, 0.05, smooth((u - 0.35) / 0.65))
}

function applyStance(pose: Pose, stance: Stance, hero: HeroId): void {
  switch (stance) {
    case 'left':
      pose.torsoY = 0.55
      pose.armRX = -0.7
      pose.armRZ = -0.9
      pose.weaponZ = 0.85
      pose.shieldZ = 0.55
      pose.shieldX = 0.15
      pose.headY = 0.2
      break
    case 'top':
      pose.torsoX = -0.22
      pose.armRX = hero === 'toa' ? -2.35 : -2.15
      pose.armLX = -1.5
      pose.weaponX = -0.75
      pose.shieldX = -0.85
      pose.headX = -0.15
      break
    case 'right':
      pose.torsoY = -0.55
      pose.armRX = -0.65
      pose.armRY = -0.7
      pose.armRZ = 0.15
      pose.weaponZ = -0.9
      pose.shieldZ = -0.2
      pose.headY = -0.2
      break
    default: {
      const leftover: never = stance
      void leftover
    }
  }
}

function applySwing(pose: Pose, dir: Stance, amount: number, kind: AttackKind): void {
  const weight = kind === 'heavy' ? 1.15 : kind === 'guardbreak' ? 0.7 : 0.85
  const swing = amount * weight
  switch (dir) {
    case 'left':
      pose.torsoY += swing * 0.85
      pose.armRX += swing * 0.45
      pose.weaponZ += swing * 0.9
      break
    case 'right':
      pose.torsoY -= swing * 0.85
      pose.armRX += swing * 0.45
      pose.weaponZ -= swing * 0.9
      break
    case 'top':
      pose.torsoX -= swing * 0.4
      pose.armRX -= swing * 0.85
      pose.weaponX -= swing * 0.55
      break
    default: {
      const leftover: never = dir
      void leftover
    }
  }
}

export function poseFor(fighter: Fighter, time: number, out: Pose): Pose {
  const pose = out
  const fresh = blankPose()
  Object.assign(pose, fresh)
  pose.torsoX += Math.sin(time * 0.0022 + (fighter.id === 'ai' ? 1 : 0)) * 0.035
  applyStance(pose, fighter.stance, fighter.hero)
  const swing = swingAmount(fighter)
  if (swing !== null && fighter.attack && fighter.attackDir) applySwing(pose, fighter.attackDir, swing, fighter.attack)

  switch (fighter.phase) {
    case 'idle':
    case 'startup':
    case 'active':
    case 'recovery':
      break
    case 'dodge':
      pose.torsoX = 0.55
      pose.hipsZ = fighter.dodgeX * 0.35
      pose.thighLX = -0.9
      pose.thighRX = 0.35
      pose.shinLX = 0.7
      break
    case 'stagger':
      pose.torsoX = 0.4
      pose.torsoY = 0.35
      pose.headX = 0.35
      pose.armRX = -0.4
      pose.armLX = -0.3
      break
    case 'guardbroken':
      pose.torsoX = 0.5
      pose.armLZ = 1.1
      pose.armRZ = -1.1
      pose.armLX = -0.2
      pose.armRX = -0.2
      pose.headX = 0.45
      pose.weaponX = 0.8
      break
    case 'dead':
      pose.hipsX = 1.15
      pose.torsoX = 0.4
      pose.thighLX = -0.2
      pose.thighRX = 0.1
      pose.headX = 0.6
      break
    case 'execution':
      if (fighter.health <= 0) {
        pose.hipsDrop = 0.48
        pose.thighLX = -1.45
        pose.thighRX = -1.35
        pose.shinLX = 1.45
        pose.shinRX = 1.4
        pose.torsoX = 0.7
        pose.headX = 0.55
        pose.armRX = -0.2
      } else {
        pose.torsoX = -0.25
        pose.armRX = -2.7
        pose.weaponX = -1.1
        pose.headX = -0.2
      }
      break
    default: {
      const leftover: never = fighter.phase
      void leftover
    }
  }
  return pose
}

function blend(current: Pose, target: Pose, amount: number): void {
  for (const key of POSE_KEYS) current[key] = current[key] + (target[key] - current[key]) * amount
}

export function updateRig(rig: Rig, fighter: Fighter, time: number, dt: number, snap: boolean): void {
  const target = poseFor(fighter, time, rig.scratch)
  const fast = fighter.phase === 'startup' || fighter.phase === 'active' || fighter.phase === 'stagger'
  const amount = snap ? 1 : 1 - Math.exp(-(fast ? 18 : 8) * dt / 1000)
  blend(rig.pose, target, amount)
  const p = rig.pose
  rig.hips.position.y = 0.82 - p.hipsDrop
  rig.hips.rotation.set(p.hipsX, 0, p.hipsZ)
  rig.torso.rotation.set(p.torsoX, p.torsoY, p.torsoZ)
  rig.head.rotation.set(p.headX, p.headY, 0)
  rig.armL.rotation.set(p.armLX, p.armLY, p.armLZ)
  rig.armR.rotation.set(p.armRX, p.armRY, p.armRZ)
  rig.foreL.rotation.set(p.foreLX, 0, 0)
  rig.foreR.rotation.set(p.foreRX, 0, 0)
  rig.thighL.rotation.set(p.thighLX, 0, 0)
  rig.thighR.rotation.set(p.thighRX, 0, 0)
  rig.shinL.rotation.set(p.shinLX, 0, 0)
  rig.shinR.rotation.set(p.shinRX, 0, 0)
  rig.weapon.rotation.z = p.weaponZ
  rig.weapon.rotation.y = p.weaponX * 0.35
  if (rig.shield) rig.shield.rotation.set(p.shieldX, 0.55, p.shieldZ)
  rig.root.position.set(fighter.x, 0, fighter.z)
  rig.root.rotation.y = fighter.yaw
}

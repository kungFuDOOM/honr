import {
  ACESFilmicToneMapping,
  CircleGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Fighter, HeroId } from '../combat/types'
import { buildArena } from './arena'
import { Effects } from './effects'
import { buildFighter, updateRig, type Rig } from './fighters'
import { createPalette } from './materials'

export type Quality = 'low' | 'high'
export type ViewMode = 'lobby' | 'fight' | 'execution'

export interface WorldView {
  mode: ViewMode
  fighters: [Fighter, Fighter]
  shake: number
  snap: boolean
  time: number
  dt: number
}

export class World {
  readonly canvas: HTMLCanvasElement
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(42, 1, 0.1, 80)
  private rigs: Record<HeroId, Rig>
  private effects: Effects
  private key: DirectionalLight
  private keyTarget = new Object3D()
  private composer: EffectComposer | null = null
  private quality: Quality = 'high'
  private desired = new Vector3()
  private look = new Vector3()
  private tip = new Vector3()
  private blobs: Record<HeroId, Mesh>
  frames = 0
  private lastDt = 16

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas')
    this.canvas.id = 'view'
    parent.appendChild(this.canvas)
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.08
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    this.renderer.setClearColor(0xb7a48c, 1)

    const fogColor = new Color(0xb7a48c)
    this.scene.background = fogColor
    this.scene.fog = new FogExp2(fogColor, 0.028)

    const pmrem = new PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    const hemi = new HemisphereLight(0xffe7cf, 0x3d2b22, 0.72)
    this.scene.add(hemi)
    this.key = new DirectionalLight(0xfff0dc, 3.3)
    this.key.position.set(5.5, 9.2, -3.2)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.shadow.camera.near = 1
    this.key.shadow.camera.far = 28
    this.key.shadow.camera.left = -9
    this.key.shadow.camera.right = 9
    this.key.shadow.camera.top = 9
    this.key.shadow.camera.bottom = -9
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.04
    this.scene.add(this.key)
    this.scene.add(this.keyTarget)
    this.key.target = this.keyTarget

    const rim = new DirectionalLight(0x9ecbff, 2.15)
    rim.position.set(-4.5, 5.2, 6.4)
    this.scene.add(rim)

    const palette = createPalette()
    this.scene.add(buildArena(palette))
    this.rigs = {
      hoplite: buildFighter('hoplite', palette),
      toa: buildFighter('toa', palette),
    }
    this.scene.add(this.rigs.hoplite.root)
    this.scene.add(this.rigs.toa.root)

    const blobMat = new MeshBasicMaterial({ color: 0x1a120e, transparent: true, opacity: 0.28, depthWrite: false })
    const blobGeo = new CircleGeometry(0.48, 16)
    this.blobs = {
      hoplite: new Mesh(blobGeo, blobMat),
      toa: new Mesh(blobGeo, blobMat),
    }
    for (const blob of [this.blobs.hoplite, this.blobs.toa]) {
      blob.rotation.x = -Math.PI / 2
      blob.position.y = 0.03
      this.scene.add(blob)
    }

    this.effects = new Effects()
    this.scene.add(this.effects.mesh)
    this.setQuality(this.quality)
    this.resize()
  }

  setQuality(quality: Quality): void {
    this.quality = quality
    const mobile = window.innerWidth < 900
    const cap = quality === 'low' ? 1 : mobile ? 1.25 : 1.5
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap))
    this.renderer.shadowMap.enabled = quality === 'high'
    this.key.castShadow = quality === 'high'
    this.key.shadow.mapSize.set(quality === 'high' ? 1024 : 1, quality === 'high' ? 1024 : 1)
    const fog = this.scene.fog
    if (fog instanceof FogExp2) fog.density = quality === 'high' ? 0.028 : 0.02
    if (quality === 'high') {
      if (!this.composer) {
        const composer = new EffectComposer(this.renderer)
        composer.addPass(new RenderPass(this.scene, this.camera))
        const bloom = new UnrealBloomPass(new Vector2(this.canvas.width, this.canvas.height), 0.18, 0.38, 0.84)
        composer.addPass(bloom)
        composer.addPass(new OutputPass())
        this.composer = composer
      }
    } else {
      this.composer = null
    }
    this.resize()
  }

  resize(): void {
    const width = window.innerWidth
    const height = Math.max(1, window.innerHeight)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.composer?.setSize(width, height)
  }

  tipOf(hero: HeroId): Vector3 {
    this.rigs[hero].tip.getWorldPosition(this.tip)
    return this.tip
  }

  burstAt(hero: HeroId, kind: 'hit' | 'parry' | 'block' | 'guardbreak'): void {
    this.rigs[hero].root.updateWorldMatrix(true, true)
    this.effects.burst(this.tipOf(hero), kind)
  }

  sync(view: WorldView): void {
    this.frames += 1
    this.lastDt = view.dt
    for (const fighter of view.fighters) {
      const rig = this.rigs[fighter.hero]
      rig.root.visible = true
      updateRig(rig, fighter, view.time, view.dt, view.snap)
      const blob = this.blobs[fighter.hero]
      blob.position.x = rig.root.position.x
      blob.position.z = rig.root.position.z
    }
    if (view.mode === 'lobby') {
      const aspect = this.camera.aspect
      const spread = aspect < 0.8 ? 0.95 : aspect > 1.7 ? 1.7 : 2.15
      this.placeLobby(this.rigs[view.fighters[0].hero], -spread, 0.05, Math.PI / 2 - 0.7)
      this.placeLobby(this.rigs[view.fighters[1].hero], spread, -0.05, -Math.PI / 2 + 0.7)
      this.blobs[view.fighters[0].hero].position.x = -spread
      this.blobs[view.fighters[1].hero].position.x = spread
    }
    this.frameCamera(view)
  }

  draw(): void {
    this.effects.update(this.lastDt)
    if (this.composer && this.quality === 'high') this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  private placeLobby(rig: Rig, x: number, z: number, yaw: number): void {
    rig.root.position.set(x, 0, z)
    rig.root.rotation.y = yaw
  }

  private frameCamera(view: WorldView): void {
    const aspect = this.camera.aspect
    const portrait = aspect < 0.9
    const wide = aspect > 1.65
    let dist = 5.6
    let height = 2.85
    let lookY = 1.2
    let fov = 44
    let sideScale = 0.62
    if (view.mode === 'lobby') {
      dist = portrait ? 6.4 : 7.0
      height = portrait ? 2.2 : 2.15
      lookY = portrait ? 1.35 : 1.1
      fov = portrait ? 48 : 38
      this.desired.set(0.2, height, dist)
      this.look.set(0, lookY, 0)
    } else {
      if (portrait) {
        dist = 7.6
        height = 3.35
        lookY = 1.15
        fov = 50
        sideScale = 0.46
      } else if (wide) {
        dist = 6.0
        height = 2.45
        lookY = 1.05
        fov = 40
        sideScale = 0.5
      }
      if (view.mode === 'execution') {
        dist *= 0.78
        sideScale *= 0.75
      }
      const player = view.fighters[0]
      const enemy = view.fighters[1]
      const dx = enemy.x - player.x
      const dz = enemy.z - player.z
      const len = Math.hypot(dx, dz) || 1
      const fx = dx / len
      const fz = dz / len
      const side = dist * sideScale
      this.desired.set(player.x - fx * dist + fz * side, height, player.z - fz * dist - fx * side)
      this.look.set(player.x * 0.3 + enemy.x * 0.7, lookY, player.z * 0.3 + enemy.z * 0.7)
    }
    const wobble = view.shake
    this.desired.x += Math.sin(view.time * 0.05) * wobble
    this.desired.y += Math.cos(view.time * 0.08) * wobble * 0.45
    if (view.snap || this.frames < 3) this.camera.position.copy(this.desired)
    else this.camera.position.lerp(this.desired, 1 - Math.exp(-8 * view.dt / 1000))
    this.camera.fov = fov
    this.camera.lookAt(this.look)
    this.camera.updateProjectionMatrix()
    this.keyTarget.position.copy(this.look)
    this.keyTarget.position.y = 0.8
  }
}

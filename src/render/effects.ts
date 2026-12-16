import {
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  Vector3,
} from 'three'

type BurstKind = 'hit' | 'parry' | 'block' | 'guardbreak'

interface Spark {
  life: number
  max: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  r: number
  g: number
  b: number
}

const COUNT = 48

export class Effects {
  readonly mesh: InstancedMesh
  private sparks: Spark[] = []
  private dummy = new Object3D()
  private matrix = new Matrix4()
  private color = new Color()

  constructor() {
    const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    this.mesh = new InstancedMesh(new OctahedronGeometry(0.055, 0), material, COUNT)
    this.mesh.instanceMatrix.setUsage(35048)
    this.mesh.frustumCulled = false
    for (let i = 0; i < COUNT; i += 1) {
      this.sparks.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 })
      this.dummy.scale.setScalar(0)
      this.dummy.updateMatrix()
      this.mesh.setMatrixAt(i, this.dummy.matrix)
      this.mesh.setColorAt(i, new Color(1, 1, 1))
    }
  }

  burst(origin: Vector3, kind: BurstKind): void {
    const tint = tintFor(kind)
    const amount = kind === 'parry' ? 20 : kind === 'guardbreak' ? 16 : 12
    let spawned = 0
    for (const spark of this.sparks) {
      if (spawned >= amount) break
      if (spark.life > 0) continue
      const angle = Math.random() * Math.PI * 2
      const speed = 1.4 + Math.random() * 3.2
      spark.life = 0.28 + Math.random() * 0.18
      spark.max = spark.life
      spark.x = origin.x
      spark.y = origin.y
      spark.z = origin.z
      spark.vx = Math.cos(angle) * speed
      spark.vz = Math.sin(angle) * speed
      spark.vy = 1.5 + Math.random() * 2.4
      spark.r = tint[0]
      spark.g = tint[1]
      spark.b = tint[2]
      spawned += 1
    }
  }

  update(dt: number): void {
    const step = dt / 1000
    for (let i = 0; i < this.sparks.length; i += 1) {
      const spark = this.sparks[i]!
      if (spark.life <= 0) {
        this.dummy.position.set(0, -10, 0)
        this.dummy.scale.setScalar(0)
      } else {
        spark.life -= step
        spark.vy -= 9 * step
        spark.x += spark.vx * step
        spark.y += spark.vy * step
        spark.z += spark.vz * step
        const scale = Math.max(0, spark.life / spark.max)
        this.dummy.position.set(spark.x, spark.y, spark.z)
        this.dummy.scale.setScalar(scale)
        this.dummy.rotation.y += step * 6
      }
      this.dummy.updateMatrix()
      this.matrix.copy(this.dummy.matrix)
      this.mesh.setMatrixAt(i, this.matrix)
      this.color.setRGB(spark.r, spark.g, spark.b)
      this.mesh.setColorAt(i, this.color)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

function tintFor(kind: BurstKind): [number, number, number] {
  switch (kind) {
    case 'hit':
      return [1, 0.72, 0.28]
    case 'parry':
      return [0.75, 0.9, 1]
    case 'block':
      return [0.98, 0.82, 0.45]
    case 'guardbreak':
      return [1, 0.38, 0.22]
    default: {
      const leftover: never = kind
      void leftover
      return [1, 1, 1]
    }
  }
}

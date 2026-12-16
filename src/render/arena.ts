import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  RingGeometry,
} from 'three'
import type { Palette } from './materials'

export function buildArena(palette: Palette): Group {
  const root = new Group()
  const ground = new Mesh(new CircleGeometry(22, 24), palette.dirt)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.5
  ground.receiveShadow = true
  root.add(ground)

  const slab = new Mesh(new CylinderGeometry(7.15, 7.35, 0.42, 20), palette.stone)
  slab.position.y = -0.21
  slab.receiveShadow = true
  slab.castShadow = true
  root.add(slab)

  const inlay = new Mesh(new RingGeometry(5.4, 6.15, 28), palette.stoneDark)
  inlay.rotation.x = -Math.PI / 2
  inlay.position.y = 0.012
  inlay.receiveShadow = true
  root.add(inlay)

  const postGeo = new CylinderGeometry(0.09, 0.12, 1.15, 6)
  const posts = new InstancedMesh(postGeo, palette.wood, 12)
  const dummy = new Object3D()
  for (let i = 0; i < 12; i += 1) {
    const angle = ((i + 0.5) / 12) * Math.PI * 2
    dummy.position.set(Math.cos(angle) * 6.55, 0.58, Math.sin(angle) * 6.55)
    dummy.scale.set(1, 0.85 + (i % 3) * 0.18, 1)
    dummy.rotation.y = angle
    dummy.updateMatrix()
    posts.setMatrixAt(i, dummy.matrix)
  }
  posts.castShadow = true
  posts.receiveShadow = true
  root.add(posts)

  const rockGeo = new CylinderGeometry(0.18, 0.28, 0.22, 5)
  const rocks = new InstancedMesh(rockGeo, palette.stoneDark, 8)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.3
    dummy.position.set(Math.cos(angle) * 8.4, -0.38, Math.sin(angle) * 8.4)
    dummy.scale.set(1 + (i % 3) * 0.4, 0.7 + (i % 2) * 0.5, 1)
    dummy.rotation.y = angle
    dummy.updateMatrix()
    rocks.setMatrixAt(i, dummy.matrix)
  }
  rocks.castShadow = true
  rocks.receiveShadow = true
  root.add(rocks)

  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4
    const pole = new Mesh(new CylinderGeometry(0.05, 0.06, 2.3, 6), palette.woodDark)
    pole.position.set(Math.cos(angle) * 5.3, 1.05, Math.sin(angle) * 5.3)
    pole.castShadow = true
    root.add(pole)
    const cloth = new Mesh(new PlaneGeometry(0.72, 1.15), palette.banner[i] ?? palette.clothRed)
    cloth.position.set(Math.cos(angle) * 5.3, 1.55, Math.sin(angle) * 5.3)
    cloth.lookAt(0, 1.55, 0)
    cloth.castShadow = true
    root.add(cloth)
  }

  return root
}

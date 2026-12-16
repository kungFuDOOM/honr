import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace, type Material } from 'three'

export interface Palette {
  bronze: MeshStandardMaterial
  bronzeDark: MeshStandardMaterial
  wood: MeshStandardMaterial
  woodDark: MeshStandardMaterial
  clothRed: MeshStandardMaterial
  clothGreen: MeshStandardMaterial
  leather: MeshStandardMaterial
  skinLight: MeshStandardMaterial
  skinDeep: MeshStandardMaterial
  ochre: MeshStandardMaterial
  bone: MeshStandardMaterial
  stone: MeshStandardMaterial
  stoneDark: MeshStandardMaterial
  dirt: MeshStandardMaterial
  dark: MeshStandardMaterial
  gold: MeshStandardMaterial
  feather: MeshStandardMaterial
  shieldFace: MeshStandardMaterial
  banner: MeshStandardMaterial[]
}

function metal(color: number, roughness: number, metalness = 0.8): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, metalness, flatShading: true })
}

function cloth(color: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: 0.94, metalness: 0, flatShading: true })
}

function shieldTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const g = canvas.getContext('2d')
  if (!g) {
    const fallback = new CanvasTexture(canvas)
    fallback.colorSpace = SRGBColorSpace
    return fallback
  }
  g.fillStyle = '#6d2c28'
  g.fillRect(0, 0, 128, 128)
  g.strokeStyle = '#e2b56a'
  g.lineWidth = 10
  g.beginPath()
  g.arc(64, 64, 42, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#e2b56a'
  g.beginPath()
  g.moveTo(64, 30)
  g.lineTo(90, 82)
  g.lineTo(64, 68)
  g.lineTo(38, 82)
  g.closePath()
  g.fill()
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function bannerTexture(ink: string, accent: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const g = canvas.getContext('2d')
  if (g) {
    g.fillStyle = ink
    g.fillRect(0, 0, 64, 128)
    g.fillStyle = accent
    g.fillRect(8, 14, 48, 12)
    g.beginPath()
    g.moveTo(32, 36)
    g.lineTo(50, 78)
    g.lineTo(32, 66)
    g.lineTo(14, 78)
    g.closePath()
    g.fill()
    g.fillRect(26, 78, 12, 34)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function createPalette(): Palette {
  const shieldMap = shieldTexture()
  return {
    bronze: metal(0xd09a55, 0.38),
    bronzeDark: metal(0x7a4e2c, 0.46, 0.7),
    wood: new MeshStandardMaterial({ color: 0x6b4328, roughness: 0.84, metalness: 0.04, flatShading: true }),
    woodDark: new MeshStandardMaterial({ color: 0x3c2616, roughness: 0.8, metalness: 0.05, flatShading: true }),
    clothRed: cloth(0x8f2f2c),
    clothGreen: cloth(0x1d4c38),
    leather: new MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.82, metalness: 0.06, flatShading: true }),
    skinLight: new MeshStandardMaterial({ color: 0xc48b64, roughness: 0.64, metalness: 0, flatShading: true }),
    skinDeep: new MeshStandardMaterial({ color: 0x8a5536, roughness: 0.68, metalness: 0, flatShading: true }),
    ochre: new MeshStandardMaterial({ color: 0xc45c2a, roughness: 0.7, metalness: 0.04, flatShading: true }),
    bone: new MeshStandardMaterial({ color: 0xe7d8c2, roughness: 0.55, metalness: 0.08, flatShading: true }),
    stone: new MeshStandardMaterial({ color: 0x8a8176, roughness: 0.96, metalness: 0.04, flatShading: true }),
    stoneDark: new MeshStandardMaterial({ color: 0x5c564e, roughness: 0.92, metalness: 0.06, flatShading: true }),
    dirt: new MeshStandardMaterial({ color: 0x6d543c, roughness: 1, metalness: 0 }),
    dark: new MeshStandardMaterial({ color: 0x1a120e, roughness: 0.72, metalness: 0.15, flatShading: true }),
    gold: metal(0xe6b85a, 0.32, 0.75),
    feather: cloth(0xf3efe4),
    shieldFace: new MeshStandardMaterial({
      map: shieldMap,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    }),
    banner: [
      new MeshStandardMaterial({ map: bannerTexture('#14695a', '#e2b657'), roughness: 0.85, metalness: 0.02 }),
      new MeshStandardMaterial({ map: bannerTexture('#1d3e66', '#d5d8dc'), roughness: 0.85, metalness: 0.02 }),
      new MeshStandardMaterial({ map: bannerTexture('#8d2e2a', '#d3924e'), roughness: 0.85, metalness: 0.02 }),
      new MeshStandardMaterial({ map: bannerTexture('#1c4a38', '#f0ddc0'), roughness: 0.85, metalness: 0.02 }),
    ],
  }
}

export function disposeMaterial(material: Material): void {
  material.dispose()
}

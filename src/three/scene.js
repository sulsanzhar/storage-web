import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { itemDef } from './catalog'
import { resolveY, size } from './room'

 

function rand(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function canvasTexture(draw, px = 256) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')
  draw(g, px, rand(7))
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const noise = (g, px, r, amount, alpha = 0.08) => {
  for (let i = 0; i < amount; i++) {
    const v = Math.floor(150 + r() * 105)
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`
    const s = 1 + r() * 3
    g.fillRect(r() * px, r() * px, s, s)
  }
}

 
const TEXTURES = {
  concrete: { m: 1.6, draw: (g, px, r) => { g.fillStyle = '#e4e4e2'; g.fillRect(0, 0, px, px); noise(g, px, r, 4000, 0.18); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(120,120,120,${0.03 + r() * 0.04})`; g.beginPath(); g.arc(r() * px, r() * px, 10 + r() * 40, 0, 7); g.fill() } } },
  plaster: { m: 1.2, draw: (g, px, r) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, px, px); noise(g, px, r, 2500, 0.07) } },
  brick: { m: 1.0, draw: (g, px, r) => {
    g.fillStyle = '#d9d6d0'; g.fillRect(0, 0, px, px)
    const rows = 8; const rh = px / rows; const bw = px / 4
    for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) {
      const v = 185 + Math.floor(r() * 50)
      g.fillStyle = `rgb(${v},${v - 8},${v - 14})`
      g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 2, y * rh + 2, bw - 4, rh - 4)
    }
    noise(g, px, r, 1500, 0.1)
  } },
  metal: { m: 0.6, draw: (g, px) => {
    const grad = g.createLinearGradient(0, 0, px, 0)
    const stops = [['#cfd3d8', 0], ['#ffffff', 0.18], ['#d9dde2', 0.32], ['#a9afb7', 0.5], ['#e7eaee', 0.68], ['#ffffff', 0.84], ['#cfd3d8', 1]]
    stops.forEach(([c, p]) => grad.addColorStop(p, c))
    g.fillStyle = grad; g.fillRect(0, 0, px, px)
  } },
  wood: { m: 1.2, draw: (g, px, r) => {
    const n = 6; const h = px / n
    for (let i = 0; i < n; i++) {
      const v = 190 + Math.floor(r() * 50)
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, i * h, px, h)
      g.fillStyle = 'rgba(60,40,20,.35)'; g.fillRect(0, i * h, px, 2)
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(80,60,40,.08)'; g.fillRect(0, i * h + r() * h, px, 1 + r() * 2) }
    }
  } },
  laminate: { m: 1.6, draw: (g, px, r) => {
    const n = 8; const h = px / n
    for (let i = 0; i < n; i++) {
      const off = r() * px
      for (let x = -1; x < 2; x++) {
        const v = 200 + Math.floor(r() * 45)
        g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(off + x * px * 0.75, i * h, px * 0.75 - 2, h - 2)
      }
      for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(90,60,30,.07)'; g.fillRect(0, i * h + r() * h, px, 1) }
    }
  } },
  tile: { m: 1.2, draw: (g, px, r) => {
    g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, px, px)
    const n = 4; const s = px / n
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 228 + Math.floor(r() * 22)
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4)
    }
  } },
  asphalt: { m: 1.2, draw: (g, px, r) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, px, px); noise(g, px, r, 6000, 0.3) } },
  slats: { m: 0.5, draw: (g, px) => {
    const n = 8; const h = px / n
    for (let i = 0; i < n; i++) {
      const grad = g.createLinearGradient(0, i * h, 0, (i + 1) * h)
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.7, '#d2d6dc'); grad.addColorStop(1, '#8e959e')
      g.fillStyle = grad; g.fillRect(0, i * h, px, h)
    }
  } },
  ribs: { m: 0.4, draw: (g, px) => {
    const grad = g.createLinearGradient(0, 0, px, 0)
    grad.addColorStop(0, '#9ea4ab'); grad.addColorStop(0.25, '#ffffff'); grad.addColorStop(0.5, '#d4d8dd'); grad.addColorStop(0.75, '#ffffff'); grad.addColorStop(1, '#9ea4ab')
    g.fillStyle = grad; g.fillRect(0, 0, px, px)
  } },
}

class TextureCache {
  constructor() { this.base = {}; this.made = [] }
  get(name, w, h) {
    const spec = TEXTURES[name] || TEXTURES.plaster
    if (!this.base[name]) this.base[name] = canvasTexture(spec.draw)
    const t = this.base[name].clone()
    t.needsUpdate = true
    t.repeat.set(Math.max(0.2, w / spec.m), Math.max(0.2, h / spec.m))
    this.made.push(t)
    return t
  }
  dispose() {
    this.made.forEach((t) => t.dispose())
    Object.values(this.base).forEach((t) => t.dispose())
  }
}

 

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra })

function block(group, w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  m.position.set(x, y + h / 2, z)
  m.castShadow = true
  m.receiveShadow = true
  group.add(m)
  return m
}

function cyl(group, r, h, material, { x = 0, y = 0, z = 0, axis = 'y', seg = 24 } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), material)
  if (axis === 'z') m.rotation.x = Math.PI / 2
  if (axis === 'x') m.rotation.z = Math.PI / 2
  m.position.set(x, y, z)
  m.castShadow = true
  group.add(m)
  return m
}

function wheel(group, r, tube, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 28), material)
  m.position.set(x, y, z)
  m.castShadow = true
  group.add(m)
  return m
}

function rod(group, a, b, r, material) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const len = va.distanceTo(vb)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), material)
  m.position.copy(va).add(vb).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize())
  m.castShadow = true
  group.add(m)
}

const BUILDERS = {
  box(g, d) {
    block(g, d.w, d.h, d.d, std(d.color, { roughness: 0.95 }))
    block(g, d.w + 0.002, 0.004, 0.08, std('#d9c49a', { roughness: 0.4 }), 0, d.h - 0.002)
  },
  box_big(g, d) { BUILDERS.box(g, d) },
  suitcase(g, d) {
    block(g, d.w, d.h - 0.08, d.d, std(d.color, { roughness: 0.5 }), 0, 0.05)
    block(g, 0.03, 0.08, 0.03, std('#222'), -0.12, d.h - 0.08); block(g, 0.03, 0.08, 0.03, std('#222'), 0.12, d.h - 0.08)
    block(g, 0.27, 0.02, 0.03, std('#222'), 0, d.h - 0.02)
    ;[[-0.2, -0.1], [0.2, -0.1], [-0.2, 0.1], [0.2, 0.1]].forEach(([x, z]) => cyl(g, 0.025, 0.04, std('#111'), { x, y: 0.025, z, axis: 'x' }))
  },
  bag(g, d) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(d.h / 2, d.w - d.h, 6, 16), std(d.color, { roughness: 1 }))
    m.rotation.z = Math.PI / 2; m.scale.set(1, 1, d.d / d.h); m.position.y = d.h / 2; m.castShadow = true; g.add(m)
  },
  sofa(g, d) {
    const fab = std(d.color, { roughness: 1 })
    block(g, d.w, 0.42, d.d, fab, 0, 0.06)
    block(g, d.w, 0.42, 0.2, fab, 0, 0.43, -d.d / 2 + 0.1)
    block(g, 0.18, 0.6, d.d, fab, -d.w / 2 + 0.09, 0.06); block(g, 0.18, 0.6, d.d, fab, d.w / 2 - 0.09, 0.06)
    const cw = (d.w - 0.36) / 2
    block(g, cw - 0.02, 0.12, d.d - 0.24, std(new THREE.Color(d.color).offsetHSL(0, 0, 0.06), { roughness: 1 }), -cw / 2, 0.48, 0.1)
    block(g, cw - 0.02, 0.12, d.d - 0.24, std(new THREE.Color(d.color).offsetHSL(0, 0, 0.06), { roughness: 1 }), cw / 2, 0.48, 0.1)
    ;[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => block(g, 0.05, 0.06, 0.05, std('#2b2b2b'), sx * (d.w / 2 - 0.1), 0, sz * (d.d / 2 - 0.1)))
  },
  armchair(g, d) { BUILDERS.sofa(g, d) },
  wardrobe(g, d) {
    const wood = std(d.color, { roughness: 0.6 })
    block(g, d.w, d.h, d.d, wood)
    block(g, 0.008, d.h - 0.1, 0.01, std('#5a4027'), 0, 0.05, d.d / 2)
    block(g, 0.02, 0.25, 0.03, std('#c9c9c9', { metalness: 0.8, roughness: 0.3 }), -0.06, d.h * 0.5, d.d / 2 + 0.015)
    block(g, 0.02, 0.25, 0.03, std('#c9c9c9', { metalness: 0.8, roughness: 0.3 }), 0.06, d.h * 0.5, d.d / 2 + 0.015)
  },
  dresser(g, d) {
    block(g, d.w, d.h, d.d, std(d.color, { roughness: 0.6 }))
    for (let i = 0; i < 3; i++) {
      const y = 0.08 + i * (d.h - 0.12) / 3
      block(g, d.w - 0.08, 0.005, 0.01, std('#5a4027'), 0, y, d.d / 2)
      block(g, 0.18, 0.025, 0.03, std('#c9c9c9', { metalness: 0.8, roughness: 0.3 }), 0, y + 0.12, d.d / 2 + 0.01)
    }
  },
  mattress(g, d) {
    block(g, d.w, d.h, d.d, std(d.color, { roughness: 1 }))
    block(g, d.w + 0.004, 0.03, d.d + 0.004, std('#c8c1b4', { roughness: 1 }), 0, d.h - 0.06)
  },
  table(g, d) {
    const wood = std(d.color, { roughness: 0.55 })
    block(g, d.w, 0.04, d.d, wood, 0, d.h - 0.04)
    ;[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => block(g, 0.05, d.h - 0.04, 0.05, wood, sx * (d.w / 2 - 0.06), 0, sz * (d.d / 2 - 0.06)))
  },
  chair(g, d) {
    const wood = std(d.color, { roughness: 0.6 })
    block(g, d.w, 0.04, d.d - 0.05, wood, 0, 0.45, 0.025)
    block(g, d.w, 0.42, 0.04, wood, 0, 0.48, -d.d / 2 + 0.02)
    ;[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => block(g, 0.035, 0.45, 0.035, wood, sx * (d.w / 2 - 0.03), 0, sz * (d.d / 2 - 0.04)))
  },
  shelf(g, d) {
    const steel = std(d.color, { metalness: 0.6, roughness: 0.4 })
    ;[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => block(g, 0.035, d.h, 0.035, steel, sx * (d.w / 2 - 0.02), 0, sz * (d.d / 2 - 0.02)))
    for (let i = 0; i < 4; i++) block(g, d.w, 0.02, d.d, std('#c7ccd3', { metalness: 0.4, roughness: 0.5 }), 0, 0.1 + i * (d.h - 0.15) / 3)
  },
  fridge(g, d) {
    const white = std(d.color, { roughness: 0.3, metalness: 0.1 })
    block(g, d.w, d.h, d.d, white)
    block(g, d.w - 0.02, 0.006, 0.01, std('#9aa3ad'), 0, d.h * 0.62, d.d / 2)
    block(g, 0.025, 0.35, 0.03, std('#9aa3ad', { metalness: 0.8 }), d.w / 2 - 0.08, d.h * 0.66, d.d / 2 + 0.015)
    block(g, 0.025, 0.25, 0.03, std('#9aa3ad', { metalness: 0.8 }), d.w / 2 - 0.08, d.h * 0.32, d.d / 2 + 0.015)
  },
  washer(g, d) {
    block(g, d.w, d.h, d.d, std(d.color, { roughness: 0.3 }))
    const door = cyl(g, 0.2, 0.03, std('#3b4757', { roughness: 0.1, metalness: 0.5 }), { y: d.h * 0.45, z: d.d / 2 + 0.01, axis: 'z', seg: 32 })
    door.castShadow = false
    block(g, d.w, 0.12, 0.01, std('#d4d9df'), 0, d.h - 0.14, d.d / 2 + 0.003)
  },
  tv(g, d) {
    block(g, d.w, d.h, d.d, std(d.color, { roughness: 0.95 }))
    block(g, d.w * 0.7, d.h * 0.55, 0.004, std('#1f2937'), 0, d.h * 0.22, d.d / 2 + 0.001)
  },
  tires(g, d) {
    const rubber = std(d.color, { roughness: 0.95 })
    const rim = std('#b8bec6', { metalness: 0.8, roughness: 0.3 })
    for (let i = 0; i < 4; i++) {
      cyl(g, d.w / 2, 0.21, rubber, { y: 0.11 + i * 0.225 })
      cyl(g, d.w / 2 - 0.1, 0.215, rim, { y: 0.11 + i * 0.225 })
    }
  },
  bike(g, d) {
    const tyre = std('#1d1d1d', { roughness: 0.9 })
    const frame = std(d.color, { metalness: 0.5, roughness: 0.35 })
    const r = 0.34
    wheel(g, r, 0.025, tyre, -d.w / 2 + r + 0.02, r + 0.025, 0)
    wheel(g, r, 0.025, tyre, d.w / 2 - r - 0.02, r + 0.025, 0)
    const bx = -d.w / 2 + r + 0.02; const fx = d.w / 2 - r - 0.02; const y0 = r + 0.025
    rod(g, [bx, y0, 0], [-0.05, y0, 0], 0.018, frame)
    rod(g, [-0.05, y0, 0], [-0.12, 0.85, 0], 0.02, frame)
    rod(g, [bx, y0, 0], [-0.12, 0.85, 0], 0.016, frame)
    rod(g, [-0.12, 0.85, 0], [fx - 0.18, 0.88, 0], 0.02, frame)
    rod(g, [-0.05, y0, 0], [fx - 0.18, 0.88, 0], 0.022, frame)
    rod(g, [fx, y0, 0], [fx - 0.2, 0.98, 0], 0.02, frame)
    rod(g, [fx - 0.2, 0.98, -0.28], [fx - 0.2, 0.98, 0.28], 0.015, std('#222'))
    block(g, 0.25, 0.05, 0.12, std('#222'), -0.14, 0.88)
  },
  moto(g, d) {
    const tyre = std('#151515', { roughness: 0.9 })
    const body = std(d.color, { metalness: 0.4, roughness: 0.35 })
    const r = 0.32
    wheel(g, r, 0.07, tyre, -d.w / 2 + r + 0.07, r + 0.07, 0)
    wheel(g, r, 0.07, tyre, d.w / 2 - r - 0.07, r + 0.07, 0)
    block(g, 0.8, 0.35, 0.32, body, 0, 0.45)
    block(g, 0.45, 0.25, 0.34, std('#d94a3a', { metalness: 0.4, roughness: 0.3 }), 0.25, 0.75)
    block(g, 0.55, 0.08, 0.3, std('#222'), -0.25, 0.8)
    rod(g, [d.w / 2 - r - 0.07, r + 0.07, 0], [0.62, 1.05, 0], 0.03, std('#999', { metalness: 0.8 }))
    rod(g, [0.62, 1.05, -0.35], [0.62, 1.05, 0.35], 0.02, std('#222'))
  },
  skis(g, d) {
    block(g, 0.11, d.h, 0.03, std(d.color, { roughness: 0.4 }), -0.07, 0, 0)
    block(g, 0.11, d.h, 0.03, std('#f2f2f2', { roughness: 0.4 }), 0.07, 0, 0.04)
  },
  stroller(g, d) {
    const fab = std(d.color, { roughness: 1 })
    block(g, d.w - 0.05, 0.4, d.d - 0.25, fab, 0, 0.4, 0.05)
    const tyre = std('#1d1d1d')
    ;[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const m = wheel(g, 0.11, 0.025, tyre, sx * (d.w / 2 - 0.04), 0.135, sz * (d.d / 2 - 0.15))
      m.rotation.y = Math.PI / 2
    })
    rod(g, [-d.w / 2 + 0.05, 0.4, -d.d / 2 + 0.1], [-d.w / 2 + 0.05, d.h, -d.d / 2], 0.012, std('#888'))
    rod(g, [d.w / 2 - 0.05, 0.4, -d.d / 2 + 0.1], [d.w / 2 - 0.05, d.h, -d.d / 2], 0.012, std('#888'))
    rod(g, [-d.w / 2 + 0.05, d.h, -d.d / 2], [d.w / 2 - 0.05, d.h, -d.d / 2], 0.015, std('#222'))
  },
}

function buildItem(inst) {
  const def = itemDef(inst.id)
  const g = new THREE.Group()
  const body = new THREE.Group()
  ;(BUILDERS[def.id] || BUILDERS.box)(body, def)
  g.add(body)
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(def.w + 0.02, def.h + 0.02, def.d + 0.02)),
    new THREE.LineBasicMaterial({ color: 0x1b5cf2 }),
  )
  outline.position.y = def.h / 2
  outline.visible = false
  outline.name = 'outline'
  g.add(outline)
  g.userData.uid = inst.uid
  return g
}

 

const DOOR_COLORS = { 'swing-gate': '#5d6c7e', 'roll-up': '#c9cfd6', door: '#8b6b4a', 'container-doors': null }

export default class StorageScene {
  constructor(host, { editable = true, autoRotate = false, onSelect, onMove } = {}) {
    this.host = host
    this.editable = editable
    this.onSelect = onSelect
    this.onMove = onMove
    this.items = []
    this.meshes = new Map()
    this.selected = null
    this.textures = new TextureCache()

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    host.appendChild(renderer.domElement)
    this.renderer = renderer

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#eef2f8')
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200)
    this.controls = new OrbitControls(this.camera, renderer.domElement)
    this.controls.enableDamping = true
    this.controls.autoRotate = autoRotate
    this.controls.autoRotateSpeed = 1.2
    this.raycaster = new THREE.Raycaster()
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    this.pointer = new THREE.Vector2()
    this.tween = null

    this.itemsGroup = new THREE.Group()
    this.scene.add(this.itemsGroup)

    this.resize = this.resize.bind(this)
    this.loop = this.loop.bind(this)
    this.ro = new ResizeObserver(this.resize)
    this.ro.observe(host)
    this.resize()

    const el = renderer.domElement
    this.handlers = {
      pointerdown: (e) => this.down(e),
      pointermove: (e) => this.move(e),
      pointerup: (e) => this.up(e),
      pointerleave: (e) => this.up(e),
    }
    Object.entries(this.handlers).forEach(([k, fn]) => el.addEventListener(k, fn))
    this.raf = requestAnimationFrame(this.loop)
  }

  resize() {
    const w = this.host.clientWidth || 1
    const h = this.host.clientHeight || 1
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  loop() {
    this.raf = requestAnimationFrame(this.loop)
    if (this.tween) {
      const t = Math.min(1, (performance.now() - this.tween.start) / 550)
      const k = 1 - (1 - t) ** 3
      this.camera.position.lerpVectors(this.tween.fromPos, this.tween.toPos, k)
      this.controls.target.lerpVectors(this.tween.fromTarget, this.tween.toTarget, k)
      this.camera.fov = this.tween.fromFov + (this.tween.toFov - this.tween.fromFov) * k
      this.camera.updateProjectionMatrix()
      if (t >= 1) this.tween = null
    }
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

   
  setRoom(room) {
    this.room = room
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup)
      disposeTree(this.roomGroup)
    }
    const { width: W, depth: D, height: H } = room
    const g = new THREE.Group()
    const tex = this.textures

    const floorMat = new THREE.MeshStandardMaterial({
      map: tex.get(room.floor, W, D),
      color: room.floorColor,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    g.add(floor)

    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.12, D + 0.24), std('#cfd6e1', { roughness: 1 }))
    slab.position.y = -0.08
    slab.receiveShadow = true
    g.add(slab)

    const wall = (w, h, x, z, ry, tint = room.wallColor, name = room.wall) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex.get(name, w, h), color: tint, roughness: room.wall === 'metal' ? 0.55 : 0.95, metalness: room.wall === 'metal' ? 0.25 : 0 }))
      m.position.set(x, h / 2, z)
      m.rotation.y = ry
      m.receiveShadow = true
      g.add(m)
      return m
    }
    wall(W, H, 0, -D / 2, 0)
    wall(W, H, 0, D / 2, Math.PI)
    wall(D, H, -W / 2, 0, Math.PI / 2)
    wall(D, H, W / 2, 0, -Math.PI / 2)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std(new THREE.Color(room.wallColor).offsetHSL(0, -0.05, 0.05), { roughness: 1 }))
    ceil.rotation.x = Math.PI / 2
    ceil.position.y = H
    g.add(ceil)

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)), new THREE.LineBasicMaterial({ color: 0x8796ad, transparent: true, opacity: 0.8 }))
    edges.position.y = H / 2
    g.add(edges)

    this.addDoor(g, room)
    if (room.window) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1, D * 0.4), 0.7), new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#9cc8f2', emissiveIntensity: 0.6 }))
      win.position.set(-W / 2 + 0.005, Math.min(1.6, H - 0.5), -D * 0.15)
      win.rotation.y = Math.PI / 2
      g.add(win)
    }

     
    const warm = room.light === 'warm'
    g.add(new THREE.HemisphereLight(0xffffff, 0x9aa7b8, 1.25))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(W * 0.6 + 2, H + 6, D * 0.4 + 3)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const s = Math.max(W, D)
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: Math.max(40, s * 3) })
    sun.shadow.bias = -0.0008
    g.add(sun)
    const bulb = new THREE.PointLight(warm ? 0xffd9a8 : 0xeef4ff, 6, Math.max(W, D) * 2.2, 1.6)
    bulb.position.set(0, H - 0.25, 0)
    g.add(bulb)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.2, W * 0.4), 0.05, 0.12), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: warm ? '#ffe2b8' : '#f2f7ff', emissiveIntensity: 1.2 }))
    lamp.position.set(0, H - 0.03, 0)
    g.add(lamp)
    this.lamp = lamp

     
    const pts = []
    for (let x = -W / 2 + 1; x < W / 2 - 0.01; x += 1) pts.push(x, 0.008, -D / 2, x, 0.008, D / 2)
    for (let z = -D / 2 + 1; z < D / 2 - 0.01; z += 1) pts.push(-W / 2, 0.008, z, W / 2, 0.008, z)
    const gridGeo = new THREE.BufferGeometry()
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    this.grid = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x1b5cf2, transparent: true, opacity: 0.18 }))
    g.add(this.grid)

    this.roomGroup = g
    this.scene.add(g)
    this.setView(this.view || 'orbit', true)
  }

  addDoor(g, room) {
    const { width: W, depth: D, height: H } = room
    const z = D / 2 - 0.006
    const plane = (w, h, x, y, material) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
      m.position.set(x, y, z)
      m.rotation.y = Math.PI
      g.add(m)
      return m
    }
    const metal = (name, w, h, color) => new THREE.MeshStandardMaterial({ map: this.textures.get(name, w, h), color, metalness: 0.35, roughness: 0.5 })
    if (room.door === 'roll-up') {
      const w = Math.min(W - 0.2, Math.max(1.2, W * 0.8)); const h = Math.min(2.1, H - 0.2)
      plane(w, h, 0, h / 2, metal('slats', w, h, DOOR_COLORS['roll-up']))
      plane(w + 0.08, 0.18, 0, h + 0.09, std('#7b8794'))
    } else if (room.door === 'swing-gate') {
      const w = Math.min(2.6, W - 0.3); const h = Math.min(2.15, H - 0.2)
      plane(w / 2 - 0.01, h, -w / 4, h / 2, metal('ribs', w / 2, h, DOOR_COLORS['swing-gate']))
      plane(w / 2 - 0.01, h, w / 4, h / 2, metal('ribs', w / 2, h, DOOR_COLORS['swing-gate']))
      plane(0.04, 0.3, 0.12, h * 0.5, std('#2b2f36'))
    } else if (room.door === 'container-doors') {
      const w = W - 0.08; const h = H - 0.08
      plane(w / 2 - 0.01, h, -w / 4, h / 2, metal('ribs', w / 2, h, room.wallColor))
      plane(w / 2 - 0.01, h, w / 4, h / 2, metal('ribs', w / 2, h, room.wallColor))
      ;[-0.35, -0.12, 0.12, 0.35].forEach((k) => plane(0.03, h - 0.1, w * k, h / 2, std('#5f6670', { metalness: 0.8, roughness: 0.3 })))
    } else {
      const w = Math.min(0.9, W - 0.2); const h = Math.min(2.05, H - 0.1)
      const x = W > 1.6 ? W / 2 - w / 2 - 0.25 : 0
      plane(w, h, x, h / 2, new THREE.MeshStandardMaterial({ map: this.textures.get('wood', w, h), color: DOOR_COLORS.door, roughness: 0.6 }))
      plane(0.05, 0.05, x - w / 2 + 0.12, 1.0, std('#d4d4d4', { metalness: 0.9, roughness: 0.2 }))
    }
  }

   
  setItems(items, selected) {
    this.items = items
    const keep = new Set(items.map((i) => i.uid))
    for (const [uid, mesh] of this.meshes) {
      if (!keep.has(uid)) {
        this.itemsGroup.remove(mesh)
        disposeTree(mesh)
        this.meshes.delete(uid)
      }
    }
    for (const it of items) {
      let mesh = this.meshes.get(it.uid)
      if (!mesh || mesh.userData.id !== it.id) {
        if (mesh) { this.itemsGroup.remove(mesh); disposeTree(mesh) }
        mesh = buildItem(it)
        mesh.userData.id = it.id
        this.meshes.set(it.uid, mesh)
        this.itemsGroup.add(mesh)
      }
      if (this.drag?.uid !== it.uid) {
        mesh.position.set(it.x, it.y || 0, it.z)
        mesh.rotation.y = (it.rot || 0) * (Math.PI / 2)
      }
    }
    this.setSelected(selected)
  }

  setSelected(uid) {
    this.selected = uid
    for (const [id, mesh] of this.meshes) {
      const o = mesh.getObjectByName('outline')
      o.visible = id === uid
      o.material.color.set(0x1b5cf2)
    }
  }

  setGrid(on) { if (this.grid) this.grid.visible = on }

   
  setView(view, instant = false) {
    this.view = view
    if (this.lamp) this.lamp.visible = view === 'inside'
    const r = this.room
    if (!r) return
    const { width: W, depth: D, height: H } = r
    const span = Math.max(W, D, H)
    let pos; let target; let fov = 50
    const c = this.controls
    c.enableZoom = true; c.enablePan = view !== 'inside'; c.minDistance = 0.01; c.maxDistance = span * 5
    c.maxPolarAngle = Math.PI / 2 - 0.02; c.minPolarAngle = 0
    c.rotateSpeed = 1
    if (view === 'inside') {
      const eye = Math.min(1.6, H - 0.25)
      pos = new THREE.Vector3(0, eye, D / 2 - 0.25)
      target = new THREE.Vector3(0, eye - 0.012, D / 2 - 0.3)
      fov = 72
      c.enableZoom = false
      c.maxPolarAngle = Math.PI - 0.2; c.minPolarAngle = 0.2
      c.rotateSpeed = -0.35
    } else if (view === 'top') {
      pos = new THREE.Vector3(0, span * 1.7 + 1.5, 0.01)
      target = new THREE.Vector3(0, 0, 0)
      fov = 45
    } else {
      const d = span * 0.95 + 1.4
      pos = new THREE.Vector3(d * 0.6, H + d * 0.5, d * 0.8)
      target = new THREE.Vector3(0, H * 0.3, 0)
      c.minDistance = 1
    }
    if (instant) {
      this.camera.position.copy(pos); c.target.copy(target); this.camera.fov = fov; this.camera.updateProjectionMatrix()
      return
    }
    this.tween = { start: performance.now(), fromPos: this.camera.position.clone(), toPos: pos, fromTarget: c.target.clone(), toTarget: target, fromFov: this.camera.fov, toFov: fov }
  }

   
  ray(e) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
  }

  pick(e) {
    this.ray(e)
    const hits = this.raycaster.intersectObjects(this.itemsGroup.children, true)
    for (const h of hits) {
      let o = h.object
      while (o && !o.userData.uid) o = o.parent
      if (o) return o.userData.uid
    }
    return null
  }

  floorPoint(e) {
    this.ray(e)
    const p = new THREE.Vector3()
    return this.raycaster.ray.intersectPlane(this.floorPlane, p) ? p : null
  }

  down(e) {
    if (!this.editable || e.button !== 0) return
    const uid = this.pick(e)
    this.downAt = { x: e.clientX, y: e.clientY, uid }
    if (!uid) return
    const it = this.items.find((i) => i.uid === uid)
    const p = this.floorPoint(e)
    if (!it || !p) return
    this.controls.enabled = false
    this.drag = { uid, dx: p.x - it.x, dz: p.z - it.z, at: { x: it.x, z: it.z, y: it.y || 0 }, valid: true, moved: false }
    this.renderer.domElement.setPointerCapture?.(e.pointerId)
    this.onSelect?.(uid)
  }

  move(e) {
    if (!this.drag) {
      if (this.editable && e.buttons === 0) this.renderer.domElement.style.cursor = this.pick(e) ? 'grab' : ''
      return
    }
    const p = this.floorPoint(e)
    if (!p) return
    const d = this.drag
    const it = this.items.find((i) => i.uid === d.uid)
    const s = size(it)
    const { width: W, depth: D } = this.room
    const snap = (v) => Math.round(v / 0.05) * 0.05
    const x = Math.min(W / 2 - s.w / 2, Math.max(-W / 2 + s.w / 2, snap(p.x - d.dx)))
    const z = Math.min(D / 2 - s.d / 2, Math.max(-D / 2 + s.d / 2, snap(p.z - d.dz)))
    const y = resolveY(it, { x, z }, this.items, this.room)
    d.moved = true
    d.valid = y !== null
    d.at = { x, z, y: y ?? d.at.y }
    const mesh = this.meshes.get(d.uid)
    mesh.position.set(x, d.at.y, z)
    const o = mesh.getObjectByName('outline')
    o.visible = true
    o.material.color.set(d.valid ? 0x1b5cf2 : 0xe5484d)
    this.renderer.domElement.style.cursor = 'grabbing'
  }

  up(e) {
    const d = this.drag
    this.drag = null
    this.controls.enabled = true
    if (d) {
      const it = this.items.find((i) => i.uid === d.uid)
      const mesh = this.meshes.get(d.uid)
      if (d.moved && d.valid) this.onMove?.(d.uid, d.at)
      else if (it) mesh.position.set(it.x, it.y || 0, it.z)
      mesh.getObjectByName('outline').material.color.set(0x1b5cf2)
      return
    }
    const a = this.downAt
    this.downAt = null
    if (a && e.type === 'pointerup' && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 4 && !a.uid) this.onSelect?.(null)
  }

  snapshot() {
    this.renderer.render(this.scene, this.camera)
    return this.renderer.domElement.toDataURL('image/jpeg', 0.85)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    const el = this.renderer.domElement
    Object.entries(this.handlers).forEach(([k, fn]) => el.removeEventListener(k, fn))
    this.controls.dispose()
    disposeTree(this.scene)
    this.textures.dispose()
    this.renderer.dispose()
    el.remove()
  }
}

function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose()
    const m = o.material
    if (Array.isArray(m)) m.forEach((x) => x.dispose())
    else m?.dispose()
  })
}

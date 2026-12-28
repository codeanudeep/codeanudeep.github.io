// The skateboard, modelled in inches. Long axis is x, wheels point down (-y).

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const WIDTH = 8.25
const THICK = 0.46
const STRAIGHT = 10.1 // where the nose and tail start to round off
const END = 6.1 // length of each rounded end
const TRUCK_X = 8.1
const AXLE_Y = -2.45
export const WHEEL_R = 1.2
export const LENGTH = 2 * (STRAIGHT + END)

const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b)

// Height of the deck: flat in the middle, scooped across, kicked up at both ends.
function height(x, z) {
  const d = Math.max(0, Math.abs(x) - 9.9)
  const kick = d < 2.4 ? (d * d) / 4.8 * 0.4 : 0.48 + (d - 2.4) * 0.4
  const scoop = 0.3 * (z / (WIDTH / 2)) ** 2 * (1 - 0.75 * smooth(10, 14, Math.abs(x)))
  return kick + scoop
}

function outline(n) {
  const points = []
  const w = WIDTH / 2
  const cap = 72
  const side = (n - 2 * cap) / 2
  for (const s of [1, -1]) {
    for (let i = 0; i < side; i++) points.push([s * (-STRAIGHT + (2 * STRAIGHT * i) / side), s * -w])
    for (let i = 0; i < cap; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / cap
      const p = 2 / 2.25
      points.push([
        s * (STRAIGHT + END * Math.abs(Math.cos(a)) ** p),
        s * w * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** p,
      ])
    }
  }
  return points
}

function deckGeometries() {
  const N = 264
  const rim = outline(N)
  const out = rim.map((_, i) => {
    const [ax, az] = rim[(i + N - 1) % N]
    const [bx, bz] = rim[(i + 1) % N]
    const l = Math.hypot(bx - ax, bz - az)
    return [(bz - az) / l, -(bx - ax) / l]
  })

  const strip = (rows, at, uv, flip) => {
    const pos = []
    const uvs = []
    const index = []
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < N; i++) {
        const p = at(r / (rows - 1), i)
        pos.push(...p)
        uvs.push(...uv(p, r / (rows - 1), i))
      }
    for (let r = 0; r < rows - 1; r++)
      for (let i = 0; i < N; i++) {
        const a = r * N + i
        const b = r * N + ((i + 1) % N)
        const c = a + N
        const d = b + N
        flip ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }

  const face = (side) => (s, i) => {
    const [x, z] = rim[i]
    const cx = THREE.MathUtils.clamp(x, -STRAIGHT, STRAIGHT)
    const px = cx + (x - cx) * s
    const pz = z * s
    return [px, height(px, pz) + (side * THICK) / 2, pz]
  }
  const planar = ([x, , z]) => [x / LENGTH + 0.5, z / WIDTH + 0.5]

  const edge = (s, i) => {
    const a = Math.PI / 2 - Math.PI * s
    const o = 0.13 * Math.cos(a) ** 0.6
    const x = rim[i][0] + out[i][0] * o
    const z = rim[i][1] + out[i][1] * o
    return [x, height(rim[i][0], rim[i][1]) + (Math.sin(a) * THICK) / 2, z]
  }

  return {
    top: strip(22, face(1), planar, false),
    bottom: strip(22, face(-1), planar, true),
    edge: strip(12, edge, (_, s, i) => [i / N, 1 - s], false),
  }
}

/* ---------- Surfaces, drawn in code ---------- */

function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function paint(w, h, draw, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(canvas)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const maple = () =>
  paint(2048, 512, (c, w, h) => {
    const r = random(7)
    c.fillStyle = '#c9a78a'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 26; i++) {
      const y = r() * h
      const g = c.createLinearGradient(0, y - 40, 0, y + 40)
      const tone = r() > 0.5 ? '222,190,160' : '172,134,104'
      g.addColorStop(0, `rgba(${tone},0)`)
      g.addColorStop(0.5, `rgba(${tone},.16)`)
      g.addColorStop(1, `rgba(${tone},0)`)
      c.fillStyle = g
      c.fillRect(0, y - 40, w, 80)
    }
    for (let i = 0; i < 900; i++) {
      const y = r() * h
      const x = r() * w - 200
      const len = 200 + r() * 1100
      const bend = (r() - 0.5) * 12
      c.strokeStyle = r() > 0.35 ? `rgba(120,78,46,${0.03 + r() * 0.09})` : `rgba(244,210,172,${0.04 + r() * 0.08})`
      c.lineWidth = 0.5 + r() * 1.3
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + len * 0.3, y + bend, x + len * 0.7, y - bend, x + len, y + bend * 0.4)
      c.stroke()
    }
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(104,66,38,${r() * 0.16})`
      c.fillRect(r() * w, r() * h, 5 + r() * 16, 1)
    }
  })

const plies = () =>
  paint(8, 140, (c, w, h) => {
    const layers = ['#d9b083', '#a87448', '#557048', '#d2a677', '#8f5d39', '#cfa172', '#6f4329']
    layers.forEach((color, i) => {
      c.fillStyle = color
      c.fillRect(0, (i * h) / 7, w, h / 7 + 1)
    })
  })

const grit = () =>
  paint(2048, 512, (c, w, h) => {
    const r = random(21)
    c.fillStyle = '#4b463e'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 90000; i++) {
      const v = r()
      c.fillStyle = v > 0.93 ? `rgba(226,214,194,${0.25 + r() * 0.5})` : v > 0.45 ? 'rgba(118,109,96,.5)' : 'rgba(24,22,19,.5)'
      c.fillRect(r() * w, r() * h, 1.7, 1.7)
    }
    // Darker where the feet pop and slide
    for (const x of [0, w]) {
      const g = c.createRadialGradient(x, h / 2, 0, x, h / 2, w * 0.17)
      g.addColorStop(0, 'rgba(18,16,14,.75)')
      g.addColorStop(1, 'rgba(18,16,14,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
  })

const worn = () =>
  paint(512, 128, (c, w, h) => {
    const r = random(11)
    c.fillStyle = '#b9b5aa'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 260; i++) {
      c.fillStyle = r() > 0.4 ? `rgba(92,86,74,${r() * 0.12})` : `rgba(238,234,222,${r() * 0.16})`
      c.beginPath()
      c.ellipse(r() * w, r() * h, 6 + r() * 38, 1 + r() * 5, 0, 0, 7)
      c.fill()
    }
  })

/* ---------- Trucks and wheels ---------- */

function lathe(points, segments = 56) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments)
}

function rounded(w, d, r) {
  const s = new THREE.Shape()
  const x = w / 2
  const y = d / 2
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}

function truck(mat) {
  const g = new THREE.Group()
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = g) => {
    const m = new THREE.Mesh(geometry, material)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const deckY = -THICK / 2

  // Baseplate with its raised block
  const plate = new THREE.ExtrudeGeometry(rounded(3.5, 2.35, 0.3), { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 8 })
  plate.rotateX(Math.PI / 2)
  add(plate, mat.dark, 0, deckY - 0.02)
  const block = new THREE.ExtrudeGeometry(rounded(1.9, 1.25, 0.35), { depth: 0.36, bevelSize: 0.09, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 8 })
  block.rotateX(Math.PI / 2)
  add(block, mat.dark, 0.1, deckY - 0.18)
  const nut = new THREE.CylinderGeometry(0.17, 0.17, 0.17, 6)
  const shank = new THREE.CylinderGeometry(0.085, 0.085, 0.3, 12)
  for (const x of [-1.38, 1.38])
    for (const z of [-0.82, 0.82]) {
      add(nut, mat.steel, x, deckY - 0.3, z)
      add(shank, mat.steel, x, deckY - 0.38, z)
    }

  // Kingpin and bushings lean toward the middle of the board
  const pin = new THREE.Group()
  pin.position.set(0.25, deckY - 0.5, 0)
  pin.rotation.z = 0.42
  g.add(pin)
  const bushing = lathe([[0.1, -0.27], [0.47, -0.27], [0.54, -0.2], [0.5, 0], [0.54, 0.2], [0.47, 0.27], [0.1, 0.27]], 36)
  add(bushing, mat.rubber, 0, -0.36, 0, pin)
  add(bushing, mat.rubber, 0, -1.28, 0, pin).scale.set(0.92, 0.85, 0.92)
  add(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 36), mat.steel, 0, -0.06, 0, pin)
  add(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 36), mat.steel, 0, -1.55, 0, pin)
  add(new THREE.CylinderGeometry(0.17, 0.17, 2, 20), mat.steel, 0, -0.95, 0, pin)
  add(new THREE.CylinderGeometry(0.29, 0.29, 0.25, 6), mat.steel, 0, -1.71, 0, pin)
  add(lathe([[0.2, -0.17], [0.6, -0.17], [0.7, -0.08], [0.7, 0.08], [0.6, 0.17], [0.2, 0.17]], 36), mat.metal, 0, -0.82, 0, pin)

  // Hanger: a wide wing that thickens toward the kingpin
  const wing = new THREE.Shape()
  wing.moveTo(-2.75, -0.26)
  wing.lineTo(2.75, -0.26)
  wing.lineTo(2.75, 0.22)
  wing.bezierCurveTo(1.7, 0.3, 1.25, 0.75, 0.62, 1.12)
  wing.lineTo(-0.62, 1.12)
  wing.bezierCurveTo(-1.25, 0.75, -1.7, 0.3, -2.75, 0.22)
  const hanger = new THREE.ExtrudeGeometry(wing, { depth: 0.3, bevelSize: 0.12, bevelThickness: 0.16, bevelSegments: 5, curveSegments: 18 })
  hanger.translate(0, 0, -0.15)
  hanger.rotateY(Math.PI / 2)
  add(hanger, mat.metal, 0, AXLE_Y).rotation.z = -0.32
  const tube = lathe([[0.01, -2.85], [0.34, -2.85], [0.38, -2.7], [0.36, -1.9], [0.47, -0.9], [0.5, 0], [0.47, 0.9], [0.36, 1.9], [0.38, 2.7], [0.34, 2.85], [0.01, 2.85]], 28)
  tube.rotateX(Math.PI / 2)
  add(tube, mat.metal, 0, AXLE_Y)

  // Pivot arm into the baseplate
  const arm = add(new THREE.CylinderGeometry(0.2, 0.4, 1.75, 22), mat.metal, -0.62, AXLE_Y + 0.92)
  arm.rotation.z = 0.62
  add(new THREE.SphereGeometry(0.33, 22, 14), mat.dark, -1.08, AXLE_Y + 1.58)

  const axle = new THREE.CylinderGeometry(0.155, 0.155, 8.75, 18)
  axle.rotateX(Math.PI / 2)
  add(axle, mat.steel, 0, AXLE_Y)

  const R = WHEEL_R
  const tyre = lathe([[0.62, -0.5], [0.78, -0.61], [0.93, -0.66], [1.06, -0.62], [1.15, -0.5], [R, -0.3], [R, 0.3], [1.15, 0.5], [1.06, 0.62], [0.93, 0.66], [0.78, 0.61], [0.62, 0.5]], 72)
  const core = lathe([[0.4, 0.33], [0.5, 0.42], [0.62, 0.5], [0.66, 0.5]], 40)
  const shield = lathe([[0.16, 0.37], [0.34, 0.37], [0.37, 0.4], [0.43, 0.4], [0.44, 0.33]], 40)
  const wheels = []
  for (const s of [-1, 1]) {
    const w = new THREE.Group()
    w.position.set(0, AXLE_Y, s * 3.6)
    g.add(w)
    add(tyre, mat.urethane, 0, 0, 0, w).rotation.x = Math.PI / 2
    for (const f of [-1, 1]) {
      add(core, mat.core, 0, 0, 0, w).rotation.x = (f * Math.PI) / 2
      add(shield, mat.steel, 0, 0, 0, w).rotation.x = (f * Math.PI) / 2
    }
    // Four spokes in the core, so you can see the wheel turn
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      add(new THREE.BoxGeometry(0.1, 0.05, 1.0), mat.urethane, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0, w).rotation.z = a + Math.PI / 2
    }
    const cap = add(new THREE.CylinderGeometry(0.27, 0.27, 0.26, 6), mat.steel, 0, 0, s * 0.62, w)
    cap.rotation.x = Math.PI / 2
    wheels.push(w)
  }
  return { group: g, wheels }
}

export function createBoard() {
  const std = (o) => new THREE.MeshStandardMaterial(o)
  const mat = {
    wood: new THREE.MeshPhysicalMaterial({ map: maple(), roughness: 0.55, clearcoat: 0.22, clearcoatRoughness: 0.45 }),
    ply: std({ map: plies(), roughness: 0.7 }),
    grip: std({ map: grit(), roughness: 0.96 }),
    metal: std({ color: '#cfcdc7', metalness: 0.88, roughness: 0.4 }),
    dark: std({ color: '#6d6c66', metalness: 0.8, roughness: 0.42 }),
    steel: std({ color: '#d6d4cd', metalness: 1, roughness: 0.24 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: '#b8480f', roughness: 0.36, clearcoat: 0.4 }),
    urethane: std({ map: worn(), roughness: 0.58 }),
    core: std({ color: '#33322e', roughness: 0.6, side: THREE.DoubleSide }),
  }

  const board = new THREE.Group()
  const deck = deckGeometries()
  for (const [geometry, material] of [[deck.top, mat.grip], [deck.bottom, mat.wood], [deck.edge, mat.ply]]) {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    board.add(m)
  }

  const wheels = []
  const bolt = new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20)
  const fixed = new THREE.Group()
  for (const s of [-1, 1]) {
    const t = truck(mat)
    t.group.position.x = s * TRUCK_X
    t.group.rotation.y = s === 1 ? Math.PI : 0
    fixed.add(t.group)
    for (const x of [-1.38, 1.38])
      for (const z of [-0.82, 0.82]) {
        const b = new THREE.Mesh(bolt, mat.dark)
        b.position.set(s * TRUCK_X + x, height(s * TRUCK_X + x, z) + THICK / 2 + 0.01, z)
        fixed.add(b)
      }
    fixed.updateMatrixWorld(true)
    for (const w of t.wheels) {
      // The turned truck rolls the other way in its own space.
      const wheel = join(w)
      wheel.name = 'wheel'
      wheel.userData.dir = -s
      const hub = new THREE.Group()
      w.matrixWorld.decompose(hub.position, hub.quaternion, hub.scale)
      hub.add(wheel)
      wheels.push(hub)
      w.removeFromParent()
    }
  }
  board.add(join(fixed), ...wheels)
  return board
}

// One mesh per material, so the board costs a handful of draw calls.
function join(group) {
  group.updateMatrixWorld(true)
  const back = group.matrixWorld.clone().invert()
  const parts = new Map()
  group.traverse((m) => {
    if (!m.isMesh) return
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(m.matrixWorld).applyMatrix4(back)
    if (!parts.has(m.material)) parts.set(m.material, [])
    parts.get(m.material).push(g)
  })
  const out = new THREE.Group()
  for (const [material, list] of parts) {
    const m = new THREE.Mesh(mergeGeometries(list), material)
    m.castShadow = m.receiveShadow = true
    out.add(m)
  }
  return out
}

export function rollWheels(board, angle) {
  board.traverse((o) => {
    if (o.name === 'wheel') o.rotation.z = -angle * o.userData.dir
  })
}

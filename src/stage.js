// Draws the board. The scroll says where it should be (see ride.js);
// here it floats, rolls, mirrors in the floor and can be picked up and flicked.

import * as THREE from 'three'
import gsap from 'gsap'
import { createBoard, rollWheels, LENGTH, WHEEL_R } from './board.js'
import { createSigns } from './signs.js'

const DISTANCE = 100
const FOV = 38
const VIEW = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) // world height on screen

const { clamp, lerp } = THREE.MathUtils
const ease = (from, to, rate, dt) => lerp(from, to, 1 - Math.exp(-rate * dt))

function studio(renderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c1b18')
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    )
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  panel('#fff1dc', 7, 9, 5, -3, 8, 4)
  panel('#fff6ea', 5, 2, 8, 9, 3, 3)
  panel('#dfe6ea', 2.6, 3, 7, -9, 1, 1)
  panel('#ffe2bf', 1.3, 12, 4, 0, -7, 5)
  panel('#fffaf0', 3.2, 12, 3, 0, 3, 10)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const map = pmrem.fromScene(scene, 0.03).texture
  pmrem.dispose()
  return map
}

export function createStage({ canvas, grab, links, work, quote, calm, onTrick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.8
  const camera = new THREE.PerspectiveCamera(FOV, 1, 20, 250)
  camera.position.z = DISTANCE

  const key = new THREE.DirectionalLight('#fff5e8', 1.85)
  key.position.set(-16, 46, 34)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 4
  key.shadow.normalBias = 0.05
  const c = key.shadow.camera
  c.left = c.bottom = -30
  c.right = c.top = 30
  c.near = 5
  c.far = 130

  const board = createBoard()
  const spin = new THREE.Group() // turns around the deck's own up axis
  spin.add(board)
  const pose = new THREE.Group()
  pose.rotation.order = 'YZX'
  pose.add(spin)
  scene.add(pose, key, key.target)

  // The same board upside down under the floor, fading with depth
  const floorAt = { value: 0 }
  const strength = { value: 0 }
  const twin = board.clone(true)
  const faded = new Map()
  twin.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = false
    if (!faded.has(m.material)) {
      const copy = m.material.clone()
      copy.transparent = true
      copy.onBeforeCompile = (shader) => {
        shader.uniforms.floorAt = floorAt
        shader.uniforms.strength = strength
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vDeep;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = (modelMatrix * vec4(transformed, 1.)).y;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vDeep;\nuniform float floorAt, strength;')
          .replace('#include <opaque_fragment>', 'diffuseColor.a *= strength * clamp(1. - (floorAt - vDeep) / 9., 0., 1.);\n#include <opaque_fragment>')
      }
      faded.set(m.material, copy)
    }
    m.material = faded.get(m.material)
  })
  const twinSpin = new THREE.Group()
  twinSpin.add(twin)
  const twinPose = new THREE.Group()
  twinPose.rotation.order = 'YZX'
  twinPose.add(twinSpin)
  const mirror = new THREE.Group()
  mirror.scale.y = -1
  mirror.add(twinPose)
  scene.add(mirror)

  const signs = createSigns(work, quote)
  scene.add(signs.group)

  // Soft shade under the wheels while riding
  const blob = document.createElement('canvas')
  blob.width = blob.height = 128
  const ctx = blob.getContext('2d')
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,.85)')
  grad.addColorStop(0.5, 'rgba(0,0,0,.38)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, depthWrite: false }),
  )
  shade.renderOrder = 5
  // Soft shadow on a wall behind the board
  const cast = new THREE.Mesh(shade.geometry, shade.material.clone())
  cast.renderOrder = 5
  scene.add(shade, cast)

  let w = 1
  let h = 1
  let unit = 1 // world size of one pixel
  let scale = 1
  const trick = { flip: 0, spin: 0, loop: 0, tilt: 0, hop: 0, enter: calm ? 0 : 1 }
  let wheels = 0
  let speed = 0
  let lastPop = -10
  let clock = 0
  let busy = false
  const pos = new THREE.Vector2()
  const vel = new THREE.Vector2()
  const home = new THREE.Vector2()
  const pointer = new THREE.Vector2()
  const look = new THREE.Vector2()
  const hold = { on: false, amount: 0, x: 0, y: 0, turn: 0, tip: 0, path: [] }

  function resize(upright) {
    w = document.documentElement.clientWidth
    h = canvas.clientHeight
    unit = VIEW / h
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return signs.build({ w, h, unit, upright, camera })
  }

  const TRICKS = {
    ollie: { pop: 1.15 },
    'high ollie': { pop: 1.9, slow: 1.3 },
    kickflip: { flip: 1 },
    heelflip: { flip: -1 },
    'double kickflip': { flip: 2, pop: 1.3, slow: 1.2 },
    'double heelflip': { flip: -2, pop: 1.3, slow: 1.2 },
    '360 shuvit': { spin: 1 },
    'frontside 360 shuvit': { spin: -1 },
    '360 flip': { flip: 1, spin: 1, pop: 1.15 },
    'laser flip': { flip: -1, spin: -1, pop: 1.15 },
    impossible: { loop: 1, pop: 1.2, slow: 1.1 },
  }

  function doTrick(name) {
    if (busy || calm) return
    busy = true
    onTrick(name)
    const { flip = 0, spin: turn = 0, loop = 0, pop = 1, slow = 1 } = TRICKS[name]
    const time = 0.95 * slow
    const full = Math.PI * 2
    gsap.timeline({
      onComplete() {
        busy = false
        trick.flip = trick.spin = trick.loop = 0
      },
    })
      .to(trick, { hop: pop, duration: time * 0.42, ease: 'power2.out' }, 0)
      .to(trick, { hop: 0, duration: time * 0.58, ease: 'power2.in' }, time * 0.42)
      .to(trick, { flip: flip * full, spin: turn * full, loop: loop * full, duration: time * 1.15, ease: 'power2.inOut' }, 0)
      // Nose up on the pop, level again before landing
      .to(trick, { tilt: 0.34, duration: time * 0.2, ease: 'power2.out' }, 0)
      .to(trick, { tilt: 0, duration: time * 0.5, ease: 'power2.inOut' }, time * 0.2)
  }

  /* ---------- Hands on the board ---------- */

  const world = (e) => [((e.clientX / w - 0.5) * VIEW * w) / h, (0.5 - e.clientY / h) * VIEW]

  grab.addEventListener('pointerdown', (e) => {
    if (e.button) return
    grab.setPointerCapture(e.pointerId)
    const [x, y] = world(e)
    Object.assign(hold, { on: true, dx: pose.position.x - x, dy: pose.position.y - y, turn: 0, tip: 0 })
    hold.x = pose.position.x
    hold.y = pose.position.y
    hold.path = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]
    pos.set(pose.position.x - home.x, pose.position.y - home.y)
    grab.classList.add('held')
    document.documentElement.classList.add('holding')
  })
  grab.addEventListener('pointermove', (e) => {
    if (!hold.on) return
    const [x, y] = world(e)
    hold.x = x + hold.dx
    hold.y = y + hold.dy
    const last = hold.path.at(-1)
    hold.turn = clamp(hold.turn + (e.clientX - last.x) * 0.0045, -1.5, 1.5)
    hold.tip = clamp(hold.tip + (e.clientY - last.y) * 0.0045, -1.2, 1.2)
    hold.path.push({ x: e.clientX, y: e.clientY, t: e.timeStamp })
  })
  const release = (e) => {
    if (!hold.on) return
    hold.on = false
    grab.classList.remove('held')
    document.documentElement.classList.remove('holding')
    if (e.type === 'pointercancel') return

    const path = hold.path
    const end = path.at(-1)
    const recent = path.find((p) => end.t - p.t < 90) ?? end
    const span = Math.max(16, e.timeStamp - recent.t)
    const vx = (end.x - recent.x) / span
    const vy = (end.y - recent.y) / span
    const pace = Math.hypot(vx, vy)
    let length = 0
    let turned = 0
    let corner = path[0]
    let heading = null
    for (const p of path) {
      const dx = p.x - corner.x
      const dy = p.y - corner.y
      const step = Math.hypot(dx, dy)
      if (step < 14) continue
      const a = Math.atan2(dy, dx)
      if (heading !== null) turned += Math.atan2(Math.sin(a - heading), Math.cos(a - heading))
      heading = a
      length += step
      corner = p
    }
    vel.set((vx * 1000 * VIEW) / h, (-vy * 1000 * VIEW) / h).clampLength(0, 70)

    const hard = pace > 2.2
    const long = e.timeStamp - path[0].t
    if (Math.abs(turned) > 5.2 && length > 220) doTrick('impossible')
    else if (Math.abs(turned) > 2.1 && length > 110) doTrick(turned > 0 ? '360 flip' : 'laser flip')
    else if (pace > 0.45 && Math.abs(vy) > Math.abs(vx)) doTrick(`${hard ? 'double ' : ''}${vy < 0 ? 'kickflip' : 'heelflip'}`)
    else if (pace > 0.45) doTrick(vx > 0 ? '360 shuvit' : 'frontside 360 shuvit')
    else if (length < 14) doTrick(long > 380 ? 'high ollie' : 'ollie')
  }
  grab.addEventListener('pointerup', release)
  grab.addEventListener('pointercancel', release)
  // On touch screens a quick swipe over the board scrolls the page as usual.
  // Press for a moment first and the finger moves the board instead.
  let pressed = 0
  grab.addEventListener('touchstart', (e) => (pressed = e.timeStamp), { passive: true })
  grab.addEventListener('touchmove', (e) => {
    if (pressed && e.timeStamp - pressed > 160) pressed = -1
    if (pressed === -1) e.preventDefault()
    else pressed = 0
  }, { passive: false })
  // Pointer taps are handled above; this is Enter or Space.
  grab.addEventListener('click', (e) => e.detail === 0 && doTrick('kickflip'))

  /* ---------- Every frame ---------- */

  const corners = []
  for (const x of [-LENGTH / 2, LENGTH / 2]) for (const y of [-3.6, 2.4]) for (const z of [-4.2, 4.2]) corners.push([x, y, z])
  const v = new THREE.Vector3()

  function placeGrab() {
    let l = Infinity
    let t = Infinity
    let r = -Infinity
    let b = -Infinity
    for (const p of corners) {
      v.set(...p).applyMatrix4(board.matrixWorld).project(camera)
      l = Math.min(l, v.x)
      r = Math.max(r, v.x)
      t = Math.min(t, -v.y)
      b = Math.max(b, -v.y)
    }
    l = (l * 0.5 + 0.5) * w
    r = (r * 0.5 + 0.5) * w
    t = (t * 0.5 + 0.5) * h
    b = (b * 0.5 + 0.5) * h
    grab.style.transform = `translate(${l.toFixed(1)}px, ${t.toFixed(1)}px)`
    grab.style.width = `${(r - l).toFixed(1)}px`
    grab.style.height = `${(b - t).toFixed(1)}px`
    return { l, t, r, b }
  }

  // now: where the ride wants the board. See POSES in ride.js.
  function update(dt, now) {
    dt = Math.min(dt, 0.05)
    clock += dt
    scale = now.size * unit
    home.set((now.x - 0.5) * w * unit, (0.5 - now.y) * VIEW)

    speed = ease(speed, now.speed, 7, dt)
    wheels += (now.rolled * unit) / (scale * WHEEL_R) + now.speed * 0.0016 * (1 - now.ground) * dt * 60
    if (now.fast && !hold.on && clock - lastPop > 2.6 && Math.abs(now.speed) > 62) {
      lastPop = clock
      doTrick('kickflip')
    }
    hold.amount = ease(hold.amount, hold.on ? 1 : 0, hold.on ? 12 : 5, dt)
    look.lerp(pointer, 1 - Math.exp(-3 * dt))

    // The hand pulls; letting go springs it back.
    for (let i = 0; i < 2; i++) {
      const s = dt / 2
      const k = hold.on ? 420 : 34
      const d = hold.on ? 34 : 7.6
      vel.x += (k * ((hold.on ? hold.x - home.x : 0) - pos.x) - d * vel.x) * s
      vel.y += (k * ((hold.on ? hold.y - home.y : 0) - pos.y) - d * vel.y) * s
      pos.x += vel.x * s
      pos.y += vel.y * s
    }
    if (!hold.on) {
      hold.turn = ease(hold.turn, 0, 3.5, dt)
      hold.tip = ease(hold.tip, 0, 3.5, dt)
    }

    const still = calm ? 0 : (1 - now.ground) * (1 - hold.amount)
    const lean = clamp(speed / 80, -1, 1) * now.ground
    const lift = trick.hop * 7.5 * scale
    const drop = trick.enter
    const swing = clamp(vel.x * 0.006, -0.35, 0.35)

    pose.position.set(
      home.x + pos.x,
      home.y + pos.y + lift + Math.sin(clock * 1.05) * 0.42 * still * scale - drop * 34,
      hold.amount * 7,
    )
    pose.rotation.set(
      now.rx + Math.sin(clock * 0.8 + 1) * 0.035 * still - look.y * 0.06 * still + hold.tip + trick.flip - drop * 5.2,
      now.ry + Math.sin(clock * 0.55) * 0.05 * still + look.x * 0.09 * still + hold.turn + Math.sin(clock * 3.1) * lean * 0.07 - drop * 2.4,
      now.rz + Math.sin(clock * 0.9) * 0.018 * still + lean * 0.035 - swing * hold.amount + trick.tilt + trick.loop,
    )
    spin.rotation.y = trick.spin
    pose.scale.setScalar(scale)
    rollWheels(board, wheels)

    const base = home.y - 3.72 * scale
    shade.visible = now.ground > 0.01
    shade.position.set(home.x + pos.x, base - 0.25 * scale, -2)
    shade.scale.set(LENGTH * (1.12 - trick.hop * 0.18) * scale, 3.4 * scale, 1)
    shade.material.opacity = now.ground * (1 - Math.min(1, trick.hop) * 0.55) * (1 - hold.amount)
    cast.visible = now.cast > 0.01
    cast.position.set(pose.position.x + 1.6 * scale, pose.position.y - 2 * scale, -6)
    cast.rotation.z = now.rz
    cast.scale.set(LENGTH * 1.25 * scale, 14 * scale, 1)
    cast.material.opacity = now.cast * (1 - Math.min(1, trick.hop) * 0.5)

    mirror.visible = now.mirror > 0.01
    if (mirror.visible) {
      mirror.position.y = 2 * base
      twinPose.position.copy(pose.position)
      twinPose.rotation.copy(pose.rotation)
      twinPose.scale.copy(pose.scale)
      twinSpin.rotation.copy(spin.rotation)
      rollWheels(twin, wheels)
      floorAt.value = base
      strength.value = 0.3 * now.mirror
    }
    signs.update(now.ride, now.floor, now.signs, links)

    key.target.position.copy(pose.position)
    key.position.copy(pose.position).add(v.set(-16, 46, 34))
    renderer.render(scene, camera)
    return placeGrab()
  }

  return {
    resize,
    update,
    doTrick,
    trick,
    point: (x, y) => pointer.set(x, y),
    warm: () => renderer.compileAsync(scene, camera),
    debug: { renderer, hold, tricks: Object.keys(TRICKS), info: () => ({ ...renderer.info.render, busy }) },
  }
}

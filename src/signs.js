// The projects and the quote: signs standing on a polished floor that the
// board rides past. Built at the size of the window, so type stays sharp.

import * as THREE from 'three'

const DEPTH = -9

const FADE = (material) => {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a *= pow(max(0., 1. - vMapUv.y * 1.5), 1.6) * .14;\n#include <opaque_fragment>',
    )
  }
  return material
}

function write(lines, { font, size, ratio, spacing = 0, height = 1.3 }) {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')
  const set = () => {
    c.font = font.replace('$', size * ratio)
    c.letterSpacing = `${spacing * size * ratio}px`
    c.textBaseline = 'alphabetic'
  }
  set()
  const width = lines.reduce((sum, [text]) => sum + c.measureText(text).width, 0)
  canvas.width = Math.ceil(width + size * ratio * 0.2)
  canvas.height = Math.ceil(size * ratio * height)
  set()
  let x = size * ratio * 0.04
  for (const [text, color] of lines) {
    c.fillStyle = color
    c.fillText(text, x, size * ratio * 0.98)
    x += c.measureText(text).width
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map, w: canvas.width / ratio, h: canvas.height / ratio, base: height - 0.98 }
}

export function createSigns(work, quote) {
  const group = new THREE.Group()
  const loader = new THREE.TextureLoader()
  const covers = work.map(({ image }) => {
    const t = loader.load(image)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  })
  const plane = new THREE.PlaneGeometry(1, 1)
  plane.translate(0, 0.5, 0)
  let items = []
  let view = null
  let width = 0
  const v = new THREE.Vector3()

  function clear() {
    for (const { mesh, mirror } of items) {
      if (!covers.includes(mesh.material.map)) mesh.material.map.dispose()
      mesh.material.dispose()
      mirror.material.dispose()
    }
    group.clear()
    items = []
  }

  // x is the middle of the item in pixels along the ride; bottom is in pixels above the floor.
  function add(map, x, w, h, bottom, order, link = null) {
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
    const mirror = new THREE.Mesh(plane, FADE(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })))
    mesh.renderOrder = order
    mirror.renderOrder = order - 10
    group.add(mesh, mirror)
    items.push({ mesh, mirror, x, w, h, bottom, link })
  }

  function build(size) {
    clear()
    view = size
    const { w: W, h: H, upright } = size
    const ratio = Math.min(devicePixelRatio, 2)
    const face = "560 $px 'Instrument Sans'"
    const mono = "500 $px 'Geist Mono'"
    const type = upright ? Math.min(W * 0.235, H * 0.17) : Math.min(W * 0.158, H * 0.27)
    const small = Math.max(11, Math.min(18, W * 0.0082))
    const pw = upright ? W * 0.76 : Math.min(W * 0.385, H * 0.62)
    const ph = pw / 1.6
    const stops = []
    let x = W * (upright ? 1.12 : 1.1)

    work.forEach((item, i) => {
      const name = write([[item.name, '#f5f4ef']], { font: face, size: type, ratio, spacing: -0.045 })
      const lead = write([[`(0${i + 1}) `, '#f5b62c'], [item.kind.toUpperCase(), '#aeaca3']], { font: mono, size: small, ratio })
      const tail = write([[item.scope.toUpperCase(), '#aeaca3']], { font: mono, size: small, ratio })
      const rise = upright ? ph + type * 0.12 : ph * 0.5 - type * 0.36
      const start = x
      const panel = upright ? x + pw / 2 : x + name.w - type * 0.32 + pw / 2
      add(name.map, x + name.w / 2, name.w, name.h, rise - name.base * type, 1)
      const top = upright ? rise + type * 0.98 : ph
      add(lead.map, x + lead.w / 2, lead.w, lead.h, top + small * (upright ? 2.5 : 0.8), 1)
      add(tail.map, upright ? x + tail.w / 2 : panel + pw / 2 - tail.w / 2, tail.w, tail.h, top + small * 0.8, 1)
      add(covers[i], panel, pw, ph, 0, 2, i)
      stops.push(panel - (upright ? 0 : name.w * 0.28))
      x = Math.max(panel + pw / 2, start + name.w) + W * (upright ? 0.34 : 0.17)
    })

    x += W * 0.1
    const say = type * (upright ? 0.72 : 0.74)
    for (const part of quote.map((q) => write(q, { font: face, size: say, ratio: Math.min(ratio, 7600 / (W * 2)), spacing: -0.045 }))) {
      add(part.map, x + part.w / 2, part.w, part.h, ph * 0.5 - say * 0.36, 1)
      x += part.w + say * 0.1
    }
    width = x
    return { width, stops, floor: ph }
  }

  // ride: pixels travelled. floor: pixel height of the floor on screen.
  function update(ride, floor, show, links) {
    group.visible = show > 0.001
    if (!group.visible) {
      links.forEach((a) => (a.style.visibility = 'hidden'))
      return
    }
    const { w: W, h: H, unit, camera } = view
    const far = (100 - DEPTH) / 100
    for (const it of items) {
      const px = it.x - ride - W / 2
      const near = Math.abs(px) < W * 0.5 + it.w * 0.6 + 60
      it.mesh.visible = it.mirror.visible = near
      if (it.link !== null) links[it.link].style.visibility = near ? 'visible' : 'hidden'
      if (!near) continue
      const turn = -THREE.MathUtils.clamp(px / W, -1.2, 1.2) * 0.42
      const y = (H / 2 - floor) * unit * far
      for (const [m, s] of [[it.mesh, 1], [it.mirror, -1]]) {
        m.position.set(px * unit * far, y + s * (it.bottom * unit * far), DEPTH)
        m.scale.set(it.w * unit * far, s * it.h * unit * far, 1)
        m.rotation.y = turn
        m.material.opacity = show
      }
      if (it.link !== null) {
        it.mesh.updateMatrixWorld()
        let l = 1e9, r = -1e9, t = 1e9, b = -1e9
        for (const [cx, cy] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) {
          v.set(cx, cy, 0).applyMatrix4(it.mesh.matrixWorld).project(camera)
          const sx = (v.x * 0.5 + 0.5) * W
          const sy = (0.5 - v.y * 0.5) * H
          l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); b = Math.max(b, sy)
        }
        const s = links[it.link].style
        s.transform = `translate(${l.toFixed(1)}px, ${t.toFixed(1)}px)`
        s.width = `${(r - l).toFixed(1)}px`
        s.height = `${(b - t).toFixed(1)}px`
      }
    }
  }

  return { group, build, update }
}

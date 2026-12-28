// The ride: turns the scroll position into where everything is.
// Every value is worked out from the scroll alone, so it plays both ways.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const part = (v, a, b) => clamp((v - a) / (b - a))
const soft = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const PI = Math.PI

const $ = (s) => document.querySelector(s)

// How calm the ride is. Higher means more scrolling for the same distance.
const CALM = 1.7

export function createRide() {
  const el = Object.fromEntries(
    ['#ride', '.hero', '.floor', '.all', '.journey', '.journey .me', '.journey .list', '.services', '.services ol', '.process', '.process .roll',
      '.read', '.read .roll', '.read .veil', '.about', '.canvas', '.frames', '.aside', '#ridden', '.contact', '.end', '#hud', '.wordmark'].map((s) => [s, $(s)]),
  )
  const frames = [...document.querySelectorAll('.frames figure')]
  const dark = el['#hud']
  const ink = dark.cloneNode(true)
  ink.removeAttribute('id')
  ink.classList.add('ink')
  ink.setAttribute('aria-hidden', 'true')
  ink.querySelectorAll('a').forEach((a) => (a.tabIndex = -1))
  ink.style.visibility = 'hidden'
  dark.after(ink)

  let W, H, P, upright, T, keys, width, stops, rate, rects, hero
  let lastRide = 0

  const isUpright = () => innerWidth <= 760 || innerWidth / innerHeight <= 0.8

  function layout(signs) {
    W = document.documentElement.clientWidth
    H = el['.hero'].offsetHeight
    upright = isUpright()
    width = signs.width
    stops = signs.stops
    document.documentElement.style.setProperty('--screen', (W / H).toFixed(4))
    document.querySelectorAll('.dims').forEach((d) => (d.textContent = `${innerWidth} × ${H}`))

    rate = ((upright ? 2.1 : 1.75) / CALM) * (W / H) // pixels ridden per pixel scrolled
    const listH = el['.journey .list'].offsetHeight
    const stepsH = Math.max(H, el['.process .roll'].offsetHeight)
    const readH = el['.read .roll'].offsetHeight
    const aboutTop = el['.about'].offsetTop

    T = {}
    P = H * CALM
    T.workEnd = (width - W * 0.1) / rate
    T.list = T.workEnd - H * 0.35
    T.row = upright ? Math.min(0.31, 0.97 - el['.services ol'].offsetHeight / H) : Math.min(0.56, 0.96 - el['.services ol'].offsetHeight / H)
    T.listH = listH
    T.services = T.list + listH + H * (1.15 - T.row)
    T.wipe = T.services + P * 1.05
    T.process = T.wipe + P * 0.95
    T.read = T.process + (stepsH - H) + P * 0.55
    T.about = T.read + H + aboutTop - H * 0.16
    T.faq = T.read + H + $('.faq').offsetTop - H * 0.02
    T.canvas = T.read + readH + H * 0.05
    T.aside = T.canvas + P * 1.0
    T.zoom = T.aside + P * 1.15
    T.contact = T.zoom + P * 0.8
    T.end = T.contact + P * 0.7
    el['#ride'].style.height = `${Math.round(T.end + H)}px`

    const base = el['.frames']
    base.style.transform = 'none'
    rects = frames.map((f) => {
      const d = f.querySelector('div')
      return { x: base.offsetLeft + f.offsetLeft, y: base.offsetTop + f.offsetTop + d.offsetTop, w: d.offsetWidth }
    })
    rects.box = { x: base.offsetLeft, y: base.offsetTop, w: base.offsetWidth }

    // Where the board rests under the name
    hero = { x: 0.5105, y: 0.782, size: Math.min(W * 0.0096, H * 0.016) }
    if (upright) {
      const word = el['.wordmark']
      const top = word.offsetTop + word.offsetHeight + W * 0.014
      const bottom = dark.querySelector('.hint-scroll').getBoundingClientRect().top
      hero = { x: 0.5, y: (top + bottom) / 2 / H, size: Math.min(W * 0.0225, (bottom - top) * 0.068) }
    }
    T.floor = H * (upright ? 0.735 : 0.7)
    poses(stepsH, readH)
  }

  /* ---------- Where the board is, stop by stop ---------- */

  function poses() {
    const full = 2 * PI
    const S = (wide, tall) => (upright ? W * tall : Math.min(W * wide, H * wide * 1.65))
    const side = S(0.0102, 0.02)
    const floorY = (T.floor + side * 3.72) / H - (side * 7.44) / H + 0.035
    const none = { ground: 0, mirror: 0, cast: 0 }
    const ride = { x: 0.5, y: floorY, size: side, rx: full + 0.09, ry: 0, rz: 0, ground: 1, mirror: 1, cast: 0 }
    const top = full + PI / 2
    const flat = { size: S(0.0076, 0.016), rx: top, ry: 0, rz: 0, ...none }
    const stand = { size: Math.min(H * 0.0178, W * 0.0125), rx: top, ry: 0, rz: PI / 2, ...none }
    const colY = Math.min(0.4, T.row - 0.13)
    const ledgeH = $('.ledge').offsetHeight
    const onLedge = (t) => (H - (t - T.read) + ledgeH * 0.6) / H
    const ledge = { x: 0.5, y: onLedge, size: S(0.0165, 0.024), rx: full + 0.2, ry: 0.06, rz: upright ? 0.05 : 0.035, ground: 1, mirror: 0, cast: 0 }
    const beside = upright
      ? { ...stand, x: 1.3, y: 0.3, size: H * 0.0068, rz: PI / 2 + 0.12 }
      : { ...stand, x: 0.135, y: 0.6, size: Math.min(H * 0.0172, W * 0.0112), rz: PI / 2 + 0.05 }
    const picked = { x: 0.47, y: 0.78, size: S(0.0104, 0.018), rx: full + 0.42, ry: -0.3, rz: -0.06, ...none }
    const ground = (t) => (H < 520 ? 0.75 : 0.62) - Math.max(0, t - T.end) / H
    const street = { x: 0.47, y: ground, size: S(0.0105, 0.0195), rx: full + 0.3, ry: 0.42, rz: 0.01, ground: 1, mirror: 0, cast: 0 }
    const over = { x: upright ? 0.78 : 0.83, y: (t) => (upright ? 0.66 : 0.6) + (T.end + H - t) / H, size: upright ? H * 0.0085 : Math.min(H * 0.0165, W * 0.012), rx: full - PI / 2, ry: 0.12, rz: PI / 2 - 0.14, ground: 0, mirror: 0, cast: 1 }
    // On phones it keeps the photo company as both scroll up
    const beside1 = (t) => Math.max(-0.25, 1.21 - (t - T.list) / H)
    const lane = upright ? [0.3, 0.44, 0.57, 0.7] : [0.36, 0.53, 0.7, 0.845]
    // No room between header and list on very short phones: the board waits outside
    if (upright && (T.row - 0.085) * H < 90) lane.fill(1.4)
    const laneY = upright ? (T.row + 0.085) / 2 : colY
    if (upright) flat.size = Math.min(flat.size, ((T.row - 0.085) * H) / 10.5)

    keys = [
      [0, { ...hero, rx: PI - 0.06, ry: 0.62, rz: 0.085, ...none }],
      [H * 0.5, ride],
      [T.workEnd - H * 0.25, ride],
      [T.workEnd + H * 0.4, { x: upright ? 0.74 : 0.375, y: upright ? beside1 : 0.84, size: S(0.014, 0.019), rx: full + 0.16, ry: PI / 2, rz: 0, ...none, ground: upright ? 0 : 1 }],
      [T.services - H * 0.75, { x: upright ? 0.74 : 0.375, y: upright ? beside1 : 0.84, size: S(0.014, 0.019), rx: full + 0.16, ry: PI / 2 - 0.35, rz: 0, ...none, ground: upright ? 0 : 1 }],
      [T.services + P * 0.05, { ...flat, x: lane[0], y: laneY, rz: -0.16 }],
      [T.services + P * 0.36, { ...flat, x: lane[1], y: laneY, rz: 0.05 }],
      [T.services + P * 0.66, { ...flat, x: lane[2], y: laneY, rz: -0.04 }],
      [T.services + P * 0.95, { ...flat, x: lane[3], y: laneY }],
      [T.wipe + P * 0.5, { ...stand, x: 0.72, y: 0.42, size: S(0.0094, 0.015), rx: top + PI, rz: PI / 2 + 0.5 }],
      [T.process, { ...stand, x: upright ? 0.86 : 0.895, y: upright ? 0.2 : 0.53, size: upright ? H * 0.006 : stand.size, rx: top + full, cast: 1 }],
      [T.read + H * 0.05, { ...stand, x: upright ? 0.86 : 0.895, y: upright ? 0.2 : 0.53, size: upright ? H * 0.006 : stand.size, rx: top + full, cast: 1 }],
      [T.read + H * 0.72, { ...ledge, rx: ledge.rx + full }],
      [T.read + H * 1.08, { ...ledge, rx: ledge.rx + full }],
      [T.read + H * 1.42, { ...beside, rx: top + full }],
      [T.canvas - H * 0.02, { ...beside, rx: top + full, rz: beside.rz - (upright ? 0.24 : 0.3) }],
      [T.canvas + P * 0.6, { ...picked, rx: picked.rx + full }],
      [T.aside - P * 0.1, { ...picked, rx: picked.rx + full }],
      [T.aside + P * 0.45, { ...picked, x: upright ? 0.5 : 0.755, y: upright ? 0.78 : 0.64, size: upright ? Math.min(W * 0.021, H * 0.0115) : S(0.0118, 0), rx: full * 2 + 0.24, ry: -0.12, rz: -0.03 }],
      [T.zoom + P * 0.1, { ...picked, x: upright ? 0.5 : 0.755, y: upright ? 0.78 : 0.64, size: upright ? Math.min(W * 0.021, H * 0.0115) : S(0.0118, 0), rx: full * 2 + 0.24, ry: -0.12, rz: -0.03 }],
      [T.contact, { ...street, rx: street.rx + full }],
      [T.end + H * 0.1, { ...street, rx: street.rx + full }],
      [T.end + H, { ...over, rx: over.rx + full * 2 }],
    ].map(([t, pose]) => ({ t, pose }))
  }

  const NUMBERS = ['x', 'y', 'size', 'rx', 'ry', 'rz', 'ground', 'mirror', 'cast']
  const now = {}

  function pose(t) {
    let i = 0
    while (i < keys.length - 2 && t > keys[i + 1].t) i++
    const a = keys[i]
    const b = keys[i + 1]
    const k = soft(part(t, a.t, b.t))
    for (const n of NUMBERS) {
      const from = typeof a.pose[n] === 'function' ? a.pose[n](t) : a.pose[n]
      const to = typeof b.pose[n] === 'function' ? b.pose[n](t) : b.pose[n]
      now[n] = mix(from, to, k)
    }
    return now
  }

  /* ---------- The page around it ---------- */

  const show = (name, on) => {
    const s = el[name].style
    const v = on ? 'visible' : 'hidden'
    if (s.visibility !== v) s.visibility = v
  }

  // View over the frames: scale and offset, moving evenly to the eye.
  function view(a, b, k) {
    const s = Math.exp(mix(Math.log(a.s), Math.log(b.s), k))
    const e = a.s === b.s ? k : (s - a.s) / (b.s - a.s)
    return { s, x: mix(a.x, b.x, e), y: mix(a.y, b.y, e) }
  }
  const fill = (r) => ({ s: W / r.w, x: -(r.x * W) / r.w, y: -(r.y * W) / r.w })

  function frame(t, speed) {
    const out = pose(t)
    out.speed = speed
    out.ride = Math.max(0, t * rate)
    out.rolled = (Math.min(out.ride, width) - Math.min(lastRide, width)) * now.ground
    lastRide = out.ride
    out.floor = T.floor + H * 0.01
    out.signs = part(t, 0, H * 0.12) * (1 - part(t, T.workEnd + H * 0.05, T.workEnd + H * 0.3))
    out.fast = t > H * 0.6 && t < T.workEnd - H * 0.3

    // Name drives off with the signs
    show('.hero', t < H)
    el['.wordmark'].style.translate = `${-out.ride}px 0`
    el['.hero'].style.setProperty('--quiet', part(t, H * 0.05, H * 0.3))
    show('.floor', t < T.workEnd + H)
    el['.floor'].style.opacity = now.mirror

    const last = stops.at(-1)
    const all = part(out.ride, last, last + W * 0.5) * (1 - part(out.ride, width - W * 0.9, width - W * 0.5))
    el['.all'].style.opacity = all
    el['.all'].style.visibility = all > 0.05 ? 'visible' : 'hidden'

    // Experience
    show('.journey', t > T.list && t < T.services + H)
    const me = part(t, T.list + H * 0.25, T.list + H * 1.1)
    const leave = Math.max(0, t - (T.services - H * 0.5))
    const list = H * 1.05 - (t - T.list)
    el['.journey .me'].style.transform = `translateY(${upright ? list : mix(H * 0.95, 0, 1 - (1 - me) ** 3) - leave}px)`
    el['.journey .list'].style.transform = `translateY(${list}px)`

    // Services
    show('.services', t > T.services - H * 0.8 && t < T.process)
    // The row follows the list up, then stays
    const row = Math.max(H * T.row, H * 1.15 + T.listH - (t - T.list))
    el['.services ol'].style.transform = `translateY(${row}px)`

    // White panel, slanted while it rises
    const p = part(t, T.wipe, T.process)
    const left = mix(1.02, -0.5, p) * H
    const right = mix(1.52, 0, p) * H
    const cover = H - (t - T.read)
    show('.process', p > 0 && cover > 0)
    if (p > 0 && cover > 0) {
      el['.process'].style.clipPath = `polygon(0 ${left}px, 100% ${right}px, 100% 100%, 0 100%)`
      const over = Math.max(0, el['.process .roll'].offsetHeight - H)
      el['.process .roll'].style.transform = `translateY(${(1 - p) * H * 0.55 - clamp(t - T.process - H * 0.2, 0, over)}px)`
    }

    // About and questions scroll like a normal page, then shrink into a frame
    const out1 = part(t, T.canvas, T.canvas + P * 0.9)
    show('.read', cover < H && t < T.canvas + P * 0.32)
    const readH = el['.read .roll'].offsetHeight
    el['.read .roll'].style.transform = `translateY(${Math.max(H - readH, Math.min(0, cover))}px)`
    const small = { s: upright ? 0.62 : 0.66, x: W / 2 - (rects.box.x + rects.box.w / 2) * (upright ? 0.62 : 0.66), y: H * (upright ? 0.17 : 0.17) - rects.box.y * (upright ? 0.62 : 0.66) }
    const rest = { s: 1, x: 0, y: 0 }
    let cam = view(fill(rects[6]), rest, soft(out1))
    const tuck = soft(part(t, T.aside, T.aside + P * 0.45))
    const zoom = soft(part(t, T.zoom, T.contact))
    if (tuck > 0) cam = view(rest, small, tuck)
    if (zoom > 0) cam = view(small, fill(rects[7]), zoom)

    const inFrame = (r) => `translate(${r.x * cam.s + cam.x}px, ${r.y * cam.s + cam.y}px) scale(${(r.w * cam.s) / W})`
    el['.read'].style.transform = out1 > 0 ? inFrame(rects[6]) : cover > 0 ? `translateY(${cover}px)` : 'none'
    el['.read'].style.opacity = 1 - part(out1, 0.12, 0.34)

    show('.canvas', out1 > 0 && zoom < 1)
    if (out1 > 0 && zoom < 1) {
      const { x, y } = rects.box
      el['.frames'].style.transform = `translate(${x * cam.s + cam.x - x}px, ${y * cam.s + cam.y - y}px) scale(${cam.s})`
      const say = part(t, T.aside + P * 0.2, T.aside + P * 0.5) * (1 - part(t, T.zoom, T.zoom + P * 0.2))
      el['.aside'].style.opacity = say
      el['.aside'].style.transform = `translateY(${(1 - say) * 30}px)`
      el['#ridden'].textContent = Math.round(t).toLocaleString('en-US')
    }

    // The last frame is the contact screen itself
    show('.contact', zoom > 0)
    el['.contact'].style.transform = zoom > 0 && zoom < 1 ? inFrame(rects[7]) : 'none'
    el['.contact'].style.opacity = part(zoom, 0, 0.3)

    // Header: dark letters exactly where the white panel is behind them
    const inkOn = p > 0 && cover > 0
    ink.style.visibility = inkOn ? 'visible' : 'hidden'
    if (inkOn) {
      const c = Math.min(H, cover)
      const [a, b] = [Math.min(left, c), Math.min(right, c)]
      ink.style.clipPath = `polygon(0 ${a}px, ${W}px ${b}px, ${W}px ${c}px, 0 ${c}px)`
      dark.style.clipPath = `polygon(evenodd, 0 0, ${W}px 0, ${W}px ${H}px, 0 ${H}px, 0 0, 0 ${a}px, ${W}px ${b}px, ${W}px ${c}px, 0 ${c}px, 0 ${a}px)`
    } else dark.style.clipPath = 'none'

    const past = Math.max(0, t - T.end)
    dark.style.transform = past ? `translateY(${-past}px)` : 'none'
    const quiet = (t > T.list + H * 0.3 && t < T.contact - P * 0.1)
    for (const hud of [dark, ink]) {
      hud.classList.toggle('quiet', quiet)
      hud.classList.toggle('away', t > H * 0.15)
    }
    out.select = part(t, T.canvas + P * 0.5, T.canvas + P * 0.7) * (1 - part(t, T.zoom, T.zoom + P * 0.12))
    out.light = inkOn && p > 0.6 && cover > H * 0.5
    out.lit = t < T.process || t > T.end
    return out
  }

  const places = () => ({
    top: 0,
    hero: 0,
    work: (stops[0] - W / 2) / rate,
    services: T.services + P * 0.5,
    process: T.process + H * 0.05,
    about: T.about,
    faq: T.faq,
    contact: T.contact + P * 0.2,
  })

  // A scroll position as a section and how far through it, so it survives a resize
  const marks = () => [0, T.list, T.services, T.wipe, T.process, T.read, T.about, T.faq, T.canvas, T.aside, T.zoom, T.contact, T.end, T.end + H]
  function locate(y) {
    const m = marks()
    let i = 0
    while (i < m.length - 2 && y >= m[i + 1]) i++
    return { i, k: part(y, m[i], m[i + 1]) }
  }
  const position = ({ i, k }) => mix(marks()[i], marks()[i + 1], k)

  return { layout, frame, locate, position, isUpright, places, stop: (i) => (stops[i] - W / 2) / rate, times: () => T }
}

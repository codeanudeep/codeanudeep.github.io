import gsap from 'gsap'
import Lenis from 'lenis'
import { createLight } from './light.js'
import { createRide } from './ride.js'
import { split } from './split.js'

const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

const light = createLight(document.querySelector('#light'))
const ride = createRide()
const $ = (q) => document.querySelector(q)
const signLinks = [...document.querySelectorAll('.sign')]
let stage = null
let before = scrollY // where the last frame was drawn

const lenis = calm ? null : new Lenis({ autoRaf: false, lerp: 0.09, wheelMultiplier: 0.65 })
const goTo = (top, now) => (lenis ? lenis.scrollTo(top, { immediate: now, duration: 2.4 }) : scrollTo(0, top))

// Used for the page's length until the 3D signs are measured
const guess = () => {
  try {
    const kept = JSON.parse(sessionStorage.getItem('signs'))
    if (kept?.size === `${innerWidth}x${innerHeight}`) return kept
  } catch {}
  return { width: innerWidth * 9, stops: [1, 2, 3, 4, 5, 6, 7].map((i) => innerWidth * 1.2 * i) }
}
let sized = null
function resize() {
  // Phones change height a little when their address bar hides; that is not a resize.
  const size = { w: innerWidth, h: innerHeight }
  const bar = matchMedia('(pointer: coarse)').matches ? 0.25 : 0
  if (sized && sized.w === size.w && Math.abs(sized.h - size.h) <= sized.h * bar) return
  sized = size
  light?.resize()
  const kept = stage && before > 5 ? ride.locate(before) : null
  const signs = stage ? stage.resize(ride.isUpright()) : guess()
  ride.layout(signs)
  // Remembered so a reload lands on the same spot
  try {
    if (stage) sessionStorage.setItem('signs', JSON.stringify({ ...signs, size: `${innerWidth}x${innerHeight}` }))
  } catch {}
  lenis?.resize()
  // Turning the phone or resizing the window keeps your place
  if (kept) {
    before = ride.position(kept)
    goTo(before, true)
  }
}
addEventListener('resize', resize)
resize()

/* ---------- Opening ---------- */

function open() {
  root.classList.add('ready')
  const tl = gsap.timeline()
  if (calm) {
    if (light) light.open = 1
    return tl.from('.hud, .hero', { autoAlpha: 0, duration: 0.4 })
  }

  const letters = split(gsap.utils.toArray('.part'))
  const lines = gsap.utils.toArray('.line')
  if (light) tl.to(light, { open: 1, duration: 2.6, ease: 'power3.out' }, 0)
  tl.from(letters, { yPercent: 118, duration: 1.25, ease: 'expo.out', stagger: 0.035 }, 0.15)
  tl.from(lines, {
    clipPath: 'inset(-20% 100% -20% 0%)',
    opacity: 0,
    duration: 0.9,
    ease: 'power3.inOut',
    stagger: 0.035,
    clearProps: 'clipPath,opacity',
  }, 0.5)
  return tl
}

async function prepareBoard() {
  try {
    const { createStage } = await import('./stage.js')
    const made = createStage({
      canvas: $('#stage'),
      grab: $('#grab'),
      links: signLinks,
      work: signLinks.map((a) => ({ ...a.dataset })),
      quote: [[['“', '#f5b62c'], ['Good design gets attention.', '#f5f4ef']], [['Great design earns trust.', '#f5f4ef'], ['”', '#f5b62c']]],
      calm,
      onTrick: showTrick,
    })
    made.resize(ride.isUpright())
    await made.warm()
    return made
  } catch (error) {
    // Without WebGL the page still works, only the board is missing.
    console.warn('The board could not be drawn.', error)
    document.querySelectorAll('.hint-scroll, .hint-grab').forEach((e) => e.remove())
    root.classList.add('flat')
    return null
  }
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function start() {
  const fonts = Promise.all([
    document.fonts.load('560 100px "Instrument Sans"'),
    document.fonts.load('400 13px "Geist Mono"'),
  ]).catch(() => {})
  await Promise.race([fonts, pause(2500)])

  // The board is prepared first so the opening never stutters. If that takes
  // long, the page opens anyway and the board drops in when it is ready.
  const board = prepareBoard()
  await Promise.race([board, pause(900)])
  const began = performance.now()
  open()

  const made = await board
  if (!made) return
  stage = made
  sized = null
  resize()
  const place = ride.places()[location.hash.slice(1)]
  if (place !== undefined && scrollY < 5) goTo(place, true)
  document.querySelector('#grab').hidden = false
  if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __ride: ride, __lenis: lenis })
  const wait = Math.max(0, 0.45 - (performance.now() - began) / 1000)
  gsap.to(stage.trick, { enter: 0, duration: 1.9, ease: 'expo.out', delay: wait })
}
start()

/* ---------- Every frame ---------- */

const pointer = { x: 0 }
const select = $('.select')
const label = $('.trick')
let speed = 0

function showTrick(name) {
  label.textContent = name
  gsap.killTweensOf(label)
  gsap.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.2 })
  gsap.to(label, { opacity: 0, duration: 0.5, delay: 1.5 })
}

gsap.ticker.lagSmoothing(500, 33)
gsap.ticker.add((time, delta) => {
  lenis?.raf(performance.now())
  const at = lenis ? lenis.animatedScroll : scrollY
  // Screen heights per second, scaled so a brisk scroll is about 60
  const v = ((at - before) / innerHeight / Math.max(delta, 4)) * 1000 * 32
  speed += (Math.max(-110, Math.min(110, v)) - speed) * (1 - Math.exp(-delta * 0.012))
  before = at

  const now = ride.frame(Math.max(0, at), speed)
  if (light && now.lit) {
    light.lean += (pointer.x - light.lean) * (1 - Math.exp(-delta * 0.002))
    light.draw(calm ? 0 : time)
  }
  if (!stage) return
  const box = stage.update(delta / 1000, now)
  select.style.visibility = now.select > 0.01 ? 'visible' : 'hidden'
  if (now.select > 0.01) {
    select.style.opacity = now.select
    select.style.transform = `translate(${box.l - 14}px, ${box.t - 14}px)`
    select.style.width = `${box.r - box.l + 28}px`
    select.style.height = `${box.b - box.t + 28}px`
  }
  if (+label.style.opacity > 0) {
    label.classList.toggle('on-light', now.light)
    label.style.transform = `translate(${Math.min(innerWidth - 90, (box.l + box.r) / 2)}px, ${Math.min(innerHeight - 34, Math.max(90, box.b + 12))}px) translateX(-50%)`
  }
})

/* ---------- Input ---------- */

if (!calm)
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    pointer.x = (e.clientX / innerWidth) * 2 - 1
    stage?.point(pointer.x, 1 - (e.clientY / innerHeight) * 2)
  })

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]')
  if (!link) return
  const place = ride.places()[link.hash.slice(1)]
  if (place === undefined) return
  e.preventDefault()
  goTo(place)
  history.replaceState(null, '', link.hash === '#top' ? location.pathname : link.hash)
})
addEventListener('hashchange', () => {
  const place = ride.places()[location.hash.slice(1)]
  if (place !== undefined) goTo(place)
})
// Tabbing to a project rides to it
signLinks.forEach((a, i) => a.addEventListener('focus', () => a.matches(':focus-visible') && goTo(ride.stop(i))))

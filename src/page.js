// What every page except the home page shares: light, smooth scrolling, the
// header that steps aside, and the board waiting in the footer.

import gsap from 'gsap'
import Lenis from 'lenis'
import { createLight } from './light.js'

const $ = (q) => document.querySelector(q)
export const root = document.documentElement
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const light = createLight($('#light'))
export const lenis = calm ? null : new Lenis({ autoRaf: false, lerp: 0.09, wheelMultiplier: 0.8 })
const hud = $('#hud')
let stage = null

/* ---------- The board waits at the end of the page ---------- */

const end = $('.end')
const label = $('.trick')
let loading = false

function showTrick(name) {
  label.textContent = name
  gsap.killTweensOf(label)
  gsap.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.2 })
  gsap.to(label, { opacity: 0, duration: 0.5, delay: 1.5 })
}

async function wakeBoard() {
  loading = true
  try {
    const { createStage } = await import('./stage.js')
    const made = createStage({ canvas: $('#stage'), grab: $('#grab'), links: [], work: [], quote: [], calm, onTrick: showTrick })
    made.resize(false)
    made.trick.enter = 0
    await made.warm()
    stage = made
    $('#grab').hidden = false
  } catch (error) {
    console.warn('The board could not be drawn.', error)
  }
}

function rest() {
  const w = root.clientWidth
  const h = innerHeight
  const box = end.getBoundingClientRect()
  const upright = w <= 760 || w / h <= 0.8
  const come = gsap.parseEase('power2.out')(Math.min(1, Math.max(0, (h - box.top) / h)))
  return {
    x: upright ? 0.78 : 0.83,
    y: (box.top + box.height * (upright ? 0.68 : 0.6)) / h + (1 - come) * 0.25,
    size: upright ? h * 0.0085 : Math.min(h * 0.0165, w * 0.012),
    rx: Math.PI * 1.5 - (1 - come) * Math.PI * 2, ry: 0.12, rz: Math.PI / 2 - 0.14 - (1 - come) * 0.7,
    ground: 0, mirror: 0, cast: 1, speed: 0, rolled: 0, ride: 0, floor: 0, signs: 0,
  }
}

/* ---------- Every page ---------- */

export const fonts = () =>
  Promise.race([
    Promise.all([document.fonts.load('560 100px "Instrument Sans"'), document.fonts.load('400 13px "Geist Mono"')]).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ])

function resize() {
  light?.resize()
  stage?.resize(false)
}
addEventListener('resize', resize)
resize()

const pointer = { x: 0 }
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || calm) return
  pointer.x = (e.clientX / innerWidth) * 2 - 1
  stage?.point(pointer.x, 1 - (e.clientY / innerHeight) * 2)
})
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]')
  if (!link || link.classList.contains('skip')) return
  const to = link.hash === '#top' ? 0 : document.getElementById(link.hash.slice(1))
  if (to === null) return
  e.preventDefault()
  const y = to === 0 ? 0 : to.getBoundingClientRect().top + scrollY - hud.offsetHeight - 24
  lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo(0, y)
})

const jobs = []
export const eachFrame = (job) => jobs.push(job)

gsap.ticker.add((time, delta) => {
  lenis?.raf(performance.now())
  hud.classList.toggle('away', scrollY > innerHeight * 0.1)
  if (light) {
    light.lean += (pointer.x - light.lean) * (1 - Math.exp(-delta * 0.002))
    light.draw(calm ? 0 : time)
  }
  jobs.forEach((job) => job(time, delta))
  const top = end.getBoundingClientRect().top
  if (!loading && (scrollY > 40 || top < innerHeight * 1.5)) wakeBoard()
  if (!stage) return
  const near = top < innerHeight * 1.1
  $('#stage').style.visibility = $('#grab').style.visibility = near ? 'visible' : 'hidden'
  // The header steps aside for the last screen
  hud.style.transform = `translateY(${Math.min(0, top - hud.offsetHeight * 1.4)}px)`
  if (!near) return
  const box = stage.update(delta / 1000, rest())
  if (+label.style.opacity > 0) label.style.transform = `translate(${Math.min(innerWidth - 90, (box.l + box.r) / 2)}px, ${Math.min(innerHeight - 34, box.b + 12)}px) translateX(-50%)`
})

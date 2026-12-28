// Case studies: opening, pictures that unveil, and the sidebar that keeps up.

import gsap from 'gsap'
import { calm, eachFrame, fonts, light, root } from './page.js'
import { split } from './split.js'

const $ = (q) => document.querySelector(q)

async function start() {
  await fonts()
  if (calm) {
    if (light) light.open = 1
    root.classList.add('ready')
    return
  }
  const tl = gsap.timeline()
  if (light) tl.to(light, { open: 1, duration: 2, ease: 'power3.out' }, 0)
  tl.from(split(gsap.utils.toArray('.open .part')), { yPercent: 118, duration: 1.15, ease: 'expo.out', stagger: 0.022 }, 0.05)
    .from('.line', { clipPath: 'inset(-20% 100% -20% 0%)', opacity: 0, duration: 0.8, ease: 'power3.inOut', stagger: 0.025, clearProps: 'clipPath,opacity' }, 0.15)
    .from('.facts-row div', { opacity: 0, y: 16, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, 0.45)
    .from('.cover span', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.3, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath' }, 0.4)
  root.classList.add('ready')
}

// Pictures below the first screen unveil once, as they arrive.
if (!calm) {
  const watch = new IntersectionObserver((list) => {
    for (const { target, isIntersecting } of list) {
      if (!isIntersecting) continue
      watch.unobserve(target)
      ;[...target.children].forEach((s, i) => setTimeout(() => s.classList.remove('waiting'), i * 110))
    }
  }, { rootMargin: '0px 0px -8% 0px' })
  document.querySelectorAll('.shots').forEach((f) => {
    if (f.getBoundingClientRect().top < innerHeight) return
    ;[...f.children].forEach((s) => s.classList.add('waiting'))
    watch.observe(f)
  })
}

// Silent videos play only while they are on screen
const saver = navigator.connection?.saveData
const seen = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) isIntersecting ? target.play().catch(() => {}) : target.pause()
}, { threshold: 0.2 })
document.querySelectorAll('video.loop').forEach((v) => (calm || saver ? (v.controls = true) : seen.observe(v)))

const cover = $('.cover')
const still = cover.classList.contains('trio')
const pictures = [...cover.querySelectorAll('img, video')]
const links = [...document.querySelectorAll('aside nav a')]
const parts = links.map((a) => document.getElementById(a.hash.slice(1)))
let active = -1

eachFrame(() => {
  // The cover widens to the edges as it rises
  const box = cover.getBoundingClientRect()
  if (!calm && innerWidth > 900 && box.bottom > 0) {
    const p = Math.min(1, Math.max(0, 1 - box.top / (innerHeight * 0.6)))
    cover.style.setProperty('--out', p.toFixed(4))
    if (!still) pictures[0].style.transform = `scale(${1.1 - p * 0.1})`
  }
  let now = 0
  parts.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.45) now = i })
  if (now !== active) {
    active = now
    links.forEach((a, i) => a.classList.toggle('on', i === now))
  }
})

start()

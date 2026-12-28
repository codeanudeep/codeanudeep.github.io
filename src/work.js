// The work page: a list of projects with a window that looks inside each one.

import gsap from 'gsap'
import { calm, fonts, light, root } from './page.js'
import { split } from './split.js'
import shots from './shots.js'

const $ = (q) => document.querySelector(q)
const wide = matchMedia('(min-width: 901px)')

/* ---------- Pictures ---------- */

const picture = (key, n) => `case/${key}-${n}.webp`

const rows = [...document.querySelectorAll('.row')].map((el) => {
  const key = el.dataset.key
  const link = el.querySelector('a')
  return { el, key, link, sizes: shots[key], name: el.querySelector('h2').textContent, note: el.querySelector('.about-it').textContent }
})

function fillStrips() {
  if (wide.matches) return
  for (const { el, key, sizes, name } of rows) {
    const strip = el.querySelector('.strip')
    if (strip.children.length) continue
    sizes.forEach(([w, h], i) => {
      const img = new Image(w, h)
      img.loading = 'lazy'
      img.alt = `${name}, picture ${i + 1} of ${sizes.length}`
      img.src = picture(key, i + 1)
      strip.append(img)
    })
  }
}
fillStrips()
wide.addEventListener('change', fillStrips)

/* ---------- The window beside the list ---------- */

const look = $('.look')
const side = $('aside')
let row = null
let shown = 0
let timer = 0

function fit([w, h]) {
  const k = Math.min(side.clientWidth / w, (innerHeight * 0.47) / h)
  look.style.width = `${Math.round(w * k)}px`
  look.style.height = `${Math.round(h * k)}px`
}

async function show(n) {
  const mine = row
  const img = new Image()
  img.alt = ''
  img.src = picture(row.key, n + 1)
  await img.decode().catch(() => {})
  if (mine !== row) return
  shown = n
  const old = [...look.children]
  fit(row.sizes[n])
  look.append(img)
  $('.count').textContent = `${n + 1} / ${row.sizes.length}`
  if (calm) old.forEach((o) => o.remove())
  else gsap.fromTo(img, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.12 }, {
    clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.75, ease: 'expo.out', onComplete: () => old.forEach((o) => o.remove()),
  })
  clearTimeout(timer)
  if (!calm) timer = setTimeout(() => !document.hidden && wide.matches && show((shown + 1) % row.sizes.length), 1900)
}

function choose(next) {
  if (row === next || !wide.matches) return
  row?.el.classList.remove('on')
  row = next
  row.el.classList.add('on')
  look.href = row.link.href
  $('.note').textContent = row.note
  clearTimeout(timer)
  show(0)
}
for (const r of rows) {
  r.link.addEventListener('pointerenter', () => choose(r))
  r.link.addEventListener('focus', () => choose(r))
}
addEventListener('resize', () => row && fit(row.sizes[shown]))
document.addEventListener('visibilitychange', () => !document.hidden && row && show(shown))
wide.addEventListener('change', () => choose(row ?? rows[0]))

/* ---------- Opening ---------- */

async function start() {
  await fonts()
  if (calm) {
    root.classList.add('ready', 'settled')
    if (light) light.open = 1
  } else {
    const tl = gsap.timeline({ onComplete: () => root.classList.add('settled') })
    if (light) tl.to(light, { open: 1, duration: 2, ease: 'power3.out' }, 0)
    tl.from(split([$('.title .part')]), { yPercent: 118, duration: 1.1, ease: 'expo.out', stagger: 0.05 }, 0.05)
      .from('.line', { clipPath: 'inset(-20% 100% -20% 0%)', opacity: 0, duration: 0.8, ease: 'power3.inOut', stagger: 0.025, clearProps: 'clipPath,opacity' }, 0.15)
      .fromTo('.row', { '--draw': 0 }, { '--draw': 1, duration: 1.1, ease: 'expo.inOut', stagger: 0.07 }, 0.2)
      .from('.row > *', { opacity: 0, y: 22, duration: 0.8, ease: 'power3.out', stagger: 0.03, clearProps: 'opacity,transform' }, 0.45)
    root.classList.add('ready')
  }
  choose(rows[0])
}

start()

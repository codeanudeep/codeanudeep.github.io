// Writes one page per case study, with the header and footer of work.html.
import { readFileSync, writeFileSync } from 'node:fs'
import cases from './cases.data.mjs'

const at = (p) => new URL(p, import.meta.url)
const base = readFileSync(at('../work.html'), 'utf8')
const sizes = JSON.parse(readFileSync(at('./large.json'), 'utf8'))
const cut = (a, b) => base.slice(base.indexOf(a), base.indexOf(b))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const two = (n) => String(n).padStart(2, '0')
const mail = 'mailto:anudeepbayard@gmail.com?subject=New%20project'

const ratio = (c, n) => {
  const [w, h] = sizes[c.key][(n.poster ?? n) - 1]
  return (n.video ? 16 / 9 : w / h).toFixed(4)
}
const picture = (c, n, first) => {
  if (n.video) {
    const about = `src="case/video/${n.video}.mp4" poster="case/large/${c.key}-${n.poster}.webp" aria-label="${esc(c.alt[n.poster])}, video" playsinline`
    return n.sound ? `<video ${about} controls preload="none"></video>` : `<video ${about} class="loop" muted loop preload="none"></video>`
  }
  const [w, h] = sizes[c.key][n - 1]
  return `<img src="case/large/${c.key}-${n}.webp" width="${w}" height="${h}" alt="${esc(c.alt[n])}"${first ? ' fetchpriority="high"' : ' loading="lazy"'} style="--r:${(w / h).toFixed(4)}" />`
}
const row = (c, list) => `            <figure class="shots">${list.map((n) => `<span style="--r:${ratio(c, n)}">${picture(c, n)}</span>`).join('')}</figure>`
const rows = (c, list = []) => list.map((r) => row(c, r)).join('\n')
const head = (title) => `<h2>${esc(title[0])}${title[1] ? ` <span>${esc(title[1])}</span>` : ''}</h2>`
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 140
}

cases.forEach((c, i) => {
  const next = cases[(i + 1) % cases.length]
  const extra = c.extra ?? []
  const parts = ['Idea', 'Approach', ...extra.map((x) => x.label), 'System', ...(c.use ? ['In use'] : []), c.endLabel ?? 'Looking back']
  const id = (p) => p.normalize('NFD').replace(/[^\w ]/g, '').toLowerCase().replaceAll(' ', '-')
  const sys = 2 + extra.length
  const steps = (list) => `<ol class="steps">
${list.map(([t, x]) => `              <li><h3>${esc(t)}</h3><p>${esc(x)}</p></li>`).join('\n')}
            </ol>`
  const text = (list) => `<div class="text">${list.map((t) => `<p>${esc(t)}</p>`).join('')}</div>`
  const live = c.live ? `<a class="button live" href="${c.live}" target="_blank" rel="noopener">Open the 3D site <i aria-hidden="true">↗</i></a>` : ''
  const label = (n) => `<p class="tag"><b>${two(n + 1)}</b> ${parts[n]}</p>`
  const html = `<!-- Written by scripts/cases.mjs from scripts/cases.data.mjs. Change those, not this file. -->
${base.slice(0, base.indexOf('<body'))
    .replace(/<title>.*?<\/title>/, `<title>${esc(c.name)}, Anudeep Bayard</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(c.summary)}`)
    .replace(/(og:title" content=")[^"]*/, `$1${esc(c.name)}, Anudeep Bayard`)
    .replace(/(og:description" content=")[^"]*/, `$1${esc(c.summary)}`)
    .replace(/(og:image" content=")[^"]*/, `$1https://codeanudeep.github.io/case/large/${c.key}-1.webp`)
    .replace('/src/work.css', '/src/case.css')}<body class="case" style="--sheet:${c.paper}">
    <canvas id="light" aria-hidden="true"></canvas>
    <a class="skip" href="#idea">Skip to the project</a>

${cut('    <div class="hud"', '    <main>').replace(' aria-current="page"', '')}    <main>
      <section class="open">
        <p class="top"><span class="line"><b class="n">(${two(i + 1)})</b> ${c.kind}</span><a href="work.html"><span class="line">All work</span></a></p>
        <h1 aria-label="${esc(c.name)}"${c.name.length > 9 ? ' class="long"' : ''}>${c.name.split(' ').map((w) => `<span class="part" aria-hidden="true">${w}</span>`).join(' ')}</h1>
        <dl class="facts-row">
${Object.entries(c.details).map(([k, v]) => `          <div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
        </dl>
        ${live}
        <figure class="cover${c.cover.length > 1 ? ' trio' : ''}">${c.cover.map((n) => `<span>${picture(c, n, true)}</span>`).join('')}</figure>
      </section>

      <div class="sheet">
        <aside>
          <p class="name">${esc(c.name)}</p>
          <p class="sum">${esc(c.summary)}</p>
          <dl>
${Object.entries(c.details).map(([k, v]) => `            <div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
          </dl>
          <nav aria-label="On this page">
${parts.map((p, n) => `            <a href="#${id(p)}">${two(n + 1)} ${p}</a>`).join('\n')}
          </nav>
          ${live || `<a class="button" href="${mail}">Start a project <i aria-hidden="true">→</i></a>`}
        </aside>

        <div class="story">
          <section id="idea">
            ${label(0)}
            ${head(c.idea.title)}
            ${text(c.idea.text)}
${rows(c, c.idea.rows)}
          </section>
          <section id="approach">
            ${label(1)}
            ${head(['How the work came together.'])}
            ${steps(c.approach)}
${rows(c, c.approachRows)}
          </section>
${extra.map((x, n) => `          <section id="${id(x.label)}">
            ${label(2 + n)}
            ${head(x.title)}
            ${x.facts ? `<ul class="figures">${x.facts.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>` : ''}
            ${x.text ? text(x.text) : ''}${x.steps ? steps(x.steps) : ''}
${rows(c, x.rows)}
          </section>
`).join('')}          <section id="system">
            ${label(sys)}
            ${head(['The parts it’s made of.'])}
            <ul class="colors">
${c.colors.map(([n, hex, use]) => `              <li style="--c:${hex}"${light(hex) ? ' class="pale"' : ''}><b>${n}</b><span>${hex}</span>${use ? `<span class="use">${esc(use)}</span>` : ''}</li>`).join('\n')}
            </ul>
            <dl class="notes">
${c.notes.map(([k, v]) => `              <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
            </dl>
${rows(c, c.systemRows)}
          </section>
${c.use ? `          <section id="in-use">
            ${label(sys + 1)}
            ${head(c.use.title)}
${rows(c, c.use.rows)}
          </section>
` : ''}        </div>
      </div>

      <section class="back" id="${id(parts.at(-1))}">
        ${label(parts.length - 1)}
        <blockquote>${esc(c.reflection)}</blockquote>
        <a class="button" href="${mail}">Start a project <i aria-hidden="true">→</i></a>
      </section>

      <a class="onward" href="${next.page}.html">
        <span class="tag">Next project</span>
        <strong>${esc(next.name)} <i aria-hidden="true">→</i></strong>
        <img src="case/${next.key}-1.webp" alt="" loading="lazy" />
      </a>
    </main>

${cut('    <footer class="end">', '    <script type="module"').replace(' aria-current="page"', '')}    <script type="module" src="/src/case.js"></script>
  </body>
</html>
`
  writeFileSync(at(`../${c.page}.html`), html.replace(/^(<!--.*?-->)\n(<!doctype html>)/i, '$2\n$1'))
})
console.log(`Wrote ${cases.length} case studies`)

// Splits a word into letters without losing the font's kerning.
export function split(parts) {
  const size = parseFloat(getComputedStyle(parts[0]).fontSize)
  const range = document.createRange()
  const jobs = parts.map((part) => {
    const node = part.firstChild
    const boxes = [...node.data].map((_, i) => {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      return range.getBoundingClientRect()
    })
    return { part, text: node.data, boxes }
  })
  return jobs.flatMap(({ part, text, boxes }) => {
    part.textContent = ''
    return [...text].map((letter, i) => {
      const span = document.createElement('span')
      span.className = 'ch'
      span.textContent = letter
      part.append(span)
      return { span, box: boxes[i] }
    })
  }).map(({ span, box }, i, all) => {
    const before = all[i - 1]
    if (before && Math.abs(before.box.top - box.top) < 2) {
      const drift = box.left - before.box.left - (span.getBoundingClientRect().left - before.span.getBoundingClientRect().left)
      if (Math.abs(drift) > 0.05) span.style.setProperty('--k', `${(drift / size).toFixed(4)}em`)
    }
    return span
  })
}

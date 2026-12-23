import { readFile } from 'node:fs/promises'
import * as logos from 'simple-icons'
import subsetFont from 'subset-font'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const font = await readFile(
  new URL(
    '../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2',
    import.meta.url,
  ),
)
const fonts = new Map()
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const rect = (x, y, w, h, r, fill, attrs = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${attrs}/>`
export const square = (x, y, w, r, color, attrs = '') => rect(x, y, w, w, r, color, attrs)
export const group = (content, attrs = '') => `<g${attrs}>${content}</g>`
export const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
export const line = (d, stroke, w = 2.5) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
export const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
export function wrap(str, n) {
  const lines = ['']
  for (const word of str.split(/\s+/)) {
    if (lines.at(-1).length + 1 + word.length > n && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim()
  }
  return lines
}

const paths = {
  briefcase: 'M3 7h18v14H3zM8 7V3h8v4M3 12q9 4 18 0M12 13v3',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  workout: 'M2 12h2m4 0h8m4 0h2M4 7h4v10H4zM16 7h4v10h-4zM2 9v6M22 9v6',
  snippet: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  document: 'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7M9 16h5',
  server: 'M3 3h18v7H3zM3 14h18v7H3zM7 6.5h1M7 17.5h1M14 6.5h3M14 17.5h3',
  terminal: 'M4 5l7 7-7 7M13 19h8',
  pin: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  repo: 'M5 18V5q0-2 2-2h12v15H7a2 2 0 0 0 0 4h12M9 3v8l2.5-2 2.5 2V3',
  arrow: 'M6 18 18 6M7 6h11v11',
  stack: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  stats: 'M4 20v-6h3v6zM11 20V4h3v16zM18 20V9h3v11z',
  code: 'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
  streak: 'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M8 15l3 3 5-5',
  folder: 'M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20',
  aws: 'M5 15a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 1 1 2 9zM3 18q9 6 17 0m-3 0h3v3',
  linkedin:
    'M3 9h3v12H3zM3 4.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0M10 21V9h3v2q2-3 5-2 3 .5 3 5v7h-3v-7q0-4-3-2-2 .5-2 3v6z',
  email: 'M2 5h20v14H2zM2 6l10 8L22 6',
  check: 'M4 12l5 5L20 6',
}
export function icon(name, x, y, size, fill) {
  const slug = name.toLowerCase().replaceAll('.', 'dot').replaceAll(' ', '')
  const key = { expressdotjs: 'express', tailwindcss: 'tailwindcss', email: 'email' }[slug] ?? slug
  const logo = logos['si' + key[0].toUpperCase() + key.slice(1)]
  const shape = logo
    ? `<path d="${logo.path}" fill="${fill}"/>`
    : line(paths[key] ?? paths.code, fill, 1.85)
  return group(shape, ` transform="translate(${x} ${y}) scale(${size / 24})"`)
}

// Quantize timings so thousands of squares share a small set of keyframes.
// Every element clears together, even when it starts late in the build.
const effects = {
  pop: [
    'opacity:0;transform:scale(.12)',
    'opacity:1;transform:scale(1.15)',
    'opacity:1;transform:scale(1)',
  ],
  flip: [
    'opacity:0;transform:scaleX(0)',
    'opacity:1;transform:scaleX(1.05)',
    'opacity:1;transform:scaleX(1)',
  ],
  drop: [
    'opacity:0;transform:translateY(-35px)',
    'opacity:1;transform:translateY(2px)',
    'opacity:1;transform:translateY(0)',
  ],
  rise: [
    'opacity:0;transform:translateY(7px)',
    'opacity:1;transform:translateY(-.5px)',
    'opacity:1;transform:translateY(0)',
  ],
  draw: ['stroke-dashoffset:1', 'stroke-dashoffset:.1', 'stroke-dashoffset:0'],
  reveal: ['opacity:0', 'opacity:.92', 'opacity:1'],
  glow: ['opacity:0', 'opacity:.85', 'opacity:0'],
}
export function canvas(theme, w, h, title, cycle) {
  const { card, border, text, secondary, squares: q } = theme
  const glyphs = new Set(),
    rules = new Map()
  function txt(x, y, str, size = 22, fill = text, anchor = 'start', attrs = '') {
    for (const c of String(str)) glyphs.add(c)
    return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}"${attrs}>${esc(str)}</text>`
  }
  function anim(start = 0, kind = 'pop', duration = 3) {
    const at = Math.round(start * 4) / 4,
      end = at + duration
    const id = kind + at * 4 + 'd' + duration * 4
    if (!rules.has(id)) {
      const [a, b, c] = effects[kind]
      rules.set(
        id,
        `.${id}{animation:${id} ${cycle}s ease-in-out infinite}@keyframes ${id}{0%,${at || 0.01}%{${a}}${at + duration * 0.75}%{${b}}${end}%,95%{${c}}99%,100%{${a}}}`,
      )
    }
    return ` class="${id}"`
  }
  function heading(symbol, label, suffix = '', sample = false) {
    const right = sample
      ? txt(w - 32, 54, 'Sample data', 18, q[4], 'end')
      : suffix
        ? txt(w - 34, 54, suffix, 18, secondary, 'end')
        : ''
    return icon(symbol, 34, 29, 30, q[3]) + txt(78, 54, label, 27) + right
  }
  async function svg(body) {
    const chars = [...glyphs].sort().join('')
    if (!fonts.has(chars))
      fonts.set(chars, (await subsetFont(font, chars, { targetFormat: 'woff2' })).toString('base64'))
    const css = `@font-face{font-family:JB;src:url(data:font/woff2;base64,${fonts.get(chars)}) format("woff2");font-weight:600}
text{font-family:JB,monospace;font-weight:600;font-variant-ligatures:none}
[class]{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:no-preference){${[...rules.values()].join('\n')}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>${esc(title)}</title><style>${css}</style>
${rect(1, 1, w - 2, h - 2, 24, card, ` stroke="${border}" stroke-width="2"`)}
${body}
</svg>\n`
  }
  return { ...theme, q, w, h, txt, anim, heading, svg }
}

export async function portrait({ path, crop, background, tolerance, ignoreCells = [] }) {
  let image = sharp(fileURLToPath(new URL(path, import.meta.url))).rotate()
  if (crop) image = image.extract(crop)
  // The photo stays inside the SVG, so the browser never fetches a second asset.
  const jpeg = await image
    .clone()
    .resize(400, 400, { fit: 'cover' })
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
    .toBuffer()
  const raw = await image.resize(40, 40, { fit: 'cover' }).ensureAlpha().raw().toBuffer()
  const pixels = Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b, a] = raw.subarray(i * 4, i * 4 + 4)
    const x = i % 40,
      y = Math.floor(i / 40)
    if (ignoreCells.some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)) return -1
    // Keep warm skin highlights that are close to the neutral wall color.
    if (
      a < 120 ||
      (background &&
        r - g < 32 &&
        Math.hypot(r - background[0], g - background[1], b - background[2]) < tolerance)
    )
      return -1
    const light = 0.299 * r + 0.587 * g + 0.114 * b
    return [25, 54, 80, 110, 138, 168].filter((t) => light >= t).length
  })
  return { pixels, jpeg: jpeg.toString('base64') }
}

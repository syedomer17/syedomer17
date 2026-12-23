import { createHash } from 'node:crypto'
import { circle, group, icon, line, rect, repeat, square, wrap } from './draw.mjs'
import { streaks, percentages } from './metrics.mjs'

const letters = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
}
const fmt = (n) => n.toLocaleString('en-US')
const squash = (s, max, size) => Math.min(size, Math.floor(max / (0.61 * s.length)))
const date = (s, year = true) =>
  new Date(s).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })

export function header({ q, txt, anim, text, secondary }, config, pixels, dark) {
  const ink = config.themes[dark ? 'dark' : 'light'].portrait
  const face = repeat(1600, (i) => {
    const x = i % 40,
      y = Math.floor(i / 40),
      tone = pixels[i]
    return square(31 + x * 9, 31 + y * 9, 7.5, 1.65, tone < 0 ? q[0] : ink[tone], anim(0.19 * (x + y)))
  })
  let out =
    face +
    icon('terminal', 438, 31, 29, q[3]) +
    txt(479, 54, config.name, 24) +
    txt(1235, 54, '@' + config.username, 21, secondary, 'end')
  const name = config.header.toUpperCase(),
    cols = Math.max(31, name.length * 6 + 1),
    step = Math.min(26, 802 / cols)
  const margin = (cols - (name.length * 6 - 1)) / 2
  let seed = 53
  out += repeat(cols * 9, (i) => {
    const x = i % cols,
      y = Math.floor(i / cols),
      col = x - margin,
      letter = letters[name[Math.floor(col / 6)]]
    const lit = (letter?.[y - 1] ?? 0) & (16 >> (col % 6))
    const X = 838 - (cols * step) / 2 + x * step,
      Y = 188 - 4.5 * step + y * step
    const px = (color, attr) =>
      square(+X.toFixed(2), +Y.toFixed(2), +(step * 0.84).toFixed(2), 4, color, attr)
    seed = (seed * 16807) % 2147483647
    const value = seed / 2147483647
    const base = px(q[value < 0.73 ? 0 : value < 0.96 ? 1 : 2], anim(x * 0.09 + y * 0.08))
    if (!lit) return base
    return (
      base +
      px(q[3], anim(4 + col * 0.41 + y * 0.09)) +
      px(config.sweep, ' opacity="0"' + anim(15 + col * 0.32, 'glow', 5))
    )
  })
  const [first, ...rest] = config.role.split(', ')
  const role = [first, rest.join(', ')]
  out += group(
    txt(438, 328, role[0], squash(role[0], 795, 25)) +
      txt(438, 363, role[1], squash(role[1], 795, 24)) +
      icon('pin', 437, 378, 23, q[3]) +
      txt(470, 397, config.location, 21, secondary),
    anim(8, 'rise'),
  )
  return out
}

export function about({ heading, q, txt, anim, secondary, border, card }, config) {
  let out = heading('terminal', 'git log --graph', 'about / ' + config.username)
  const rows = config.about.map(({ message, date }, i) => {
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7)
    const y = 106 + i * 84
    const head = i === 0 ? '(HEAD -> main)' : ''
    const lines = wrap((head ? 'X'.repeat(head.length) + ' ' : '') + message, 77)
    const first = head ? lines[0].slice(head.length + 1) : lines[0]
    const label =
      txt(72, y, hash, 20, q[4]) +
      txt(1240, y, date, 19, secondary, 'end') +
      (head ? txt(187, y, head, 20, q[4]) : '') +
      txt(187 + (head ? (head.length + 1) * 12 : 0), y, first, 20) +
      lines
        .slice(1)
        .map((t, j) => txt(187, y + 28 * (j + 1), t, 20))
        .join('')
    if (i < config.about.length - 1)
      out += `<path d="M47 ${y - 7}v84" pathLength="1" stroke="${q[2]}" stroke-width="3" stroke-dasharray="1" fill="none"${anim(2 + i * 4, 'draw', 4)}/>`
    return group(
      circle(47, y - 7, 10, card) +
        circle(47, y - 7, 8, q[3]) +
        circle(47, y - 7, 3.8, i ? card : q[3]) +
        label,
      anim(1 + i * 4, 'rise'),
    )
  })
  return out + rows.join('')
}

export function stack({ heading, q, txt, anim, text, border }, config) {
  return (
    heading('stack', 'Tech stack') +
    config.stack
      .map((name, i) => {
        const x = 34 + (i % 8) * 153,
          y = 84 + Math.floor(i / 8) * 153
        return group(
          square(x, y, 141, 16, q[0], ` stroke="${border}" stroke-width="1.3"`) +
            icon(name, x + 43.5, y + 24, 54, text) +
            txt(x + 70.5, y + 114, name, squash(name, 130, 19), text, 'middle'),
          anim(1 + i * 0.87, 'flip', 4),
        )
      })
      .join('')
  )
}

export function stats({ heading, txt, anim, q, secondary, text }, data) {
  const metrics = [
    ['Commits', data.commits],
    ['PRs', data.prs],
    ['Issues', data.issues],
    ['Stars', data.stars],
    ['Repos', data.repos],
  ]
  const max = Math.log1p(Math.max(1, ...metrics.map(([, v]) => v)))
  return (
    heading('stats', 'GitHub stats', '', data.sample) +
    metrics
      .map(([label, value], i) => {
        const x = 83 + i * 115,
          n = Math.ceil((Math.log1p(value) / max) * 11)
        return (
          repeat(n, (j) =>
            rect(x - 37, 330 - j * 19, 74, 15, 4, q[j === n - 1 ? 4 : 3], anim(i * 1.4 + j, 'drop')),
          ) +
          group(
            txt(x, 336 - n * 19, fmt(value), squash(fmt(value), 104, 27), text, 'middle'),
            anim(i * 1.4 + n, 'rise'),
          ) +
          txt(x, 380, label, 20, secondary, 'middle')
        )
      })
      .join('') +
    txt(313, 428, '365d activity  /  public stars & repos', 18, secondary, 'middle')
  )
}

export function languages({ heading, txt, anim, q, secondary, text }, data) {
  const langs = percentages(data.languages)
  const colors = [q[3], q[4], q[2], secondary, q[1], text]
  const cells = langs.flatMap(({ n }, i) => Array(n).fill(colors[i]))
  const top = 230 - (langs.length - 1) * 24
  return (
    heading('code', 'Languages', '', data.sample) +
    repeat(100, (i) =>
      square(34 + (i % 10) * 29, 89 + Math.floor(i / 10) * 29, 24, 5, cells[i] ?? q[0], anim(0.155 * i)),
    ) +
    (langs.length
      ? langs
          .map(({ name, n }, i) => {
            const y = top + i * 48
            return group(
              square(350, y - 15, 16, 4, colors[i]) +
                txt(378, y, name, squash(name, 154, 20)) +
                txt(591, y, n + '%', 21, text, 'end'),
              anim(i * 2, 'rise'),
            )
          })
          .join('')
      : txt(352, 235, 'No language data', 20, secondary)) +
    txt(313, 428, '1 square = 1% of code by size', 18, secondary, 'middle')
  )
}

export function streak({ heading, txt, anim, q, secondary, text, border }, data) {
  const { days } = data
  const { longest, current, total } = streaks(days)
  const offset = new Date(days[0].date).getUTCDay()
  const peak = Math.max(1, ...days.map((d) => d.count))
  const longestDates = new Set(longest.map((d) => d.date))
  let out =
    heading('streak', 'Contribution calendar') +
    (data.sample ? txt(850, 54, 'Sample data', 18, q[4], 'end') : '')
  let lastMonth = -5,
    step = 0
  for (const [i, d] of days.entries()) {
    const col = Math.floor((i + offset) / 7),
      row = (i + offset) % 7,
      x = 35 + col * 15.5,
      y = 118 + row * 15.5
    if (d.date.endsWith('-01') && col - lastMonth >= 3 && col < 51) {
      out += txt(
        x,
        99,
        new Date(d.date).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        16,
        secondary,
      )
      lastMonth = col
    }
    const level = Math.ceil((Math.log1p(d.count) / Math.log1p(peak)) * 4)
    out += square(x, y, 12.6, 3, q[level], anim(col * 0.165 + row * 0.1))
    if (longestDates.has(d.date))
      out += square(
        x,
        y,
        12.6,
        3,
        q[4],
        ` stroke="${text}" stroke-width="1"` + anim(10 + (step++ * 12) / longest.length),
      )
  }
  out +=
    square(35, 255, 14, 3, q[4], ` stroke="${text}"`) +
    txt(60, 268, 'Longest streak', 17, secondary) +
    txt(655, 268, 'Less', 17, secondary, 'end') +
    repeat(5, (i) => square(668 + i * 26, 252, 19, 4, q[i])) +
    txt(808, 268, 'More', 17, secondary)
  out += line('M887 35V270', border, 2)
  const range = (ds) =>
    ds.length
      ? date(ds[0].date, ds[0].date.slice(0, 4) !== ds.at(-1).date.slice(0, 4)) +
        ' - ' +
        date(ds.at(-1).date)
      : 'No active days'
  const entries = [
    ['Total', fmt(total), range(days)],
    ['Current streak', current.length + 'd', range(current)],
    ['Longest streak', longest.length + 'd', range(longest)],
  ]
  return (
    out +
    entries
      .map(([label, v, dates], i) => {
        const y = 58 + i * 87
        return group(
          txt(918, y, label, 20) +
            txt(1244, y, v, 25, q[4], 'end') +
            txt(918, y + 30, dates, 17, secondary),
          anim(5 + i * 4, 'rise'),
        )
      })
      .join('')
  )
}

export function project({ txt, anim, q, text, secondary, border }, item) {
  const repo = new URL(item.url).pathname.split('/').filter(Boolean).at(-1)
  const lines = wrap(item.description, 45)
  let pos = 194
  return (
    group(
      icon('repo', 30, 25, 25, q[3]) +
        txt(68, 45, repo, squash(repo, 464, 18), secondary) +
        icon('arrow', 562, 24, 28, q[4]),
      anim(1, 'rise'),
    ) +
    group(
      txt(32, 94, item.name, squash(item.name, 560, 28)) +
        lines.map((s, i) => txt(32, 139 + i * 29, s, 20, secondary)).join(''),
      anim(4, 'rise'),
    ) +
    line('M32 220H594', border, 1.5) +
    circle(40, 257, 7, q[3]) +
    txt(56, 264, item.language, 18) +
    item.tags
      .map((tag, i) => {
        const w = 22 + tag.length * 10.2,
          x = pos
        pos += w + 9
        return group(
          rect(x, 239, w, 37, 9, q[0]) + txt(x + w / 2, 264, tag, 17, text, 'middle'),
          anim(7 + i * 2),
        )
      })
      .join('')
  )
}

export function button({ txt, anim, q, text }, item) {
  return group(
    icon(item.name, 26, 28, 34, text) + txt(76, 53, item.name, 23) + icon('arrow', 242, 30, 27, q[4]),
    anim(1, 'flip', 5),
  )
}

export function footer({ txt, anim, q, secondary }) {
  return (
    icon('terminal', 33, 33, 28, q[3]) +
    txt(75, 55, 'git push origin main', 22) +
    repeat(34, (i) => square(385 + 16 * i, 40, 12, 3, q[3], anim(i * 0.45))) +
    group(
      icon('check', 970, 34, 26, q[4]) + txt(1008, 55, 'Everything up-to-date', 19, secondary),
      anim(16, 'rise'),
    )
  )
}

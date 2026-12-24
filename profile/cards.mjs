import { createHash } from 'node:crypto'
import { circle, group, icon, line, rect, repeat, square, wrap } from './draw.mjs'
import { streaks, percentages, yearToDate } from './metrics.mjs'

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

// Sweep a translucent mosaic over the sharp, fixed portrait. Small groups of
// adjacent diagonals share a single animation and disappear at rest.
function avatar({ q, anim }, config, { pixels, jpeg }, dark) {
  const mode = config.photo.mode ?? 'hybrid'
  if (!['photo', 'hybrid', 'pixels'].includes(mode))
    throw Error('Use photo, hybrid or pixels for photo.mode')
  const ink = config.themes[dark ? 'dark' : 'light'].portrait
  const clip =
    '<defs><clipPath id="frame"><path d="M66 40H354V48H366V60H378V72H386V348H378V360H366V372H354V380H66V372H54V360H42V348H34V72H42V60H54V48H66Z"/></clipPath></defs>'
  const bands = Array(20).fill('')
  if (mode !== 'photo') {
    for (const [i, tone] of pixels.entries()) {
      const x = i % 40,
        y = Math.floor(i / 40)
      bands[Math.floor((x + y) / 4)] += square((340 + 88 * x) / 10, (340 + 88 * y) / 10, 8, 1.6, tone < 0 ? q[0] : ink[tone])
    }
  }
  const tiles = bands
    .map((cells, i) => {
      if (!cells) return ''
      const attrs =
        mode === 'hybrid'
          ? ' opacity="0"' + anim(i * 0.48, 'mosaic', 4)
          : anim(i * 0.48, 'reveal', 4)
      return group(cells, attrs)
    })
    .join('')
  const image =
    mode === 'pixels'
      ? ''
      : `<image x="34" y="34" width="352" height="352" href="data:image/jpeg;base64,${jpeg}"/>`
  const corners = 'M30 72V36H66M354 36H390V72M390 348V384H354M66 384H30V348'
  return clip + group(image + tiles, ' clip-path="url(#frame)"') + line(corners, q[3], 4)
}

export function header(c, config, photo, dark) {
  const { q, txt, anim, secondary } = c
  const face = avatar(c, config, photo, dark)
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
      Y = 184 - 4.5 * step + y * step
    const px = (color, attr) =>
      square(+X.toFixed(2), +Y.toFixed(2), +(step * 0.84).toFixed(2), 4, color, attr)
    seed = (seed * 16807) % 2147483647
    const value = seed / 2147483647
    const base = px(q[value < 0.84 ? 0 : value < 0.985 || letter ? 1 : 2])
    if (!lit) return base
    return (
      base +
      px(q[3], anim(1 + col * 0.46 + y * 0.09, 'letter', 4)) +
      px(config.sweep, ' opacity="0"' + anim(8 + col * 0.46, 'glow', 4))
    )
  })
  const [first, ...rest] = config.role.split(', ')
  const role = [first, rest.join(', ')]
  out += group(
    txt(438, 328, role[0], squash(role[0], 500, 25)) +
      txt(438, 363, role[1], squash(role[1], 500, 24)) +
      icon('pin', 437, 378, 23, q[3]) +
      txt(470, 397, config.location, 21, secondary),
    anim(1, 'rise'),
  )
  const label = config.portfolio.label
  // GitHub links the entire picture. This gives visitors a visible destination.
  out +=
    rect(960, 319, 278, 64, 13, q[3]) +
    txt(983, 359, label, squash(label, 195, 23), '#FFFFFF') +
    icon('arrow', 1189, 335, 32, '#FFFFFF')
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

export function experience(
  { heading, txt, anim, q, text, secondary, card, border },
  { experience, resume },
) {
  const button =
    rect(946, 18, 300, 56, 12, q[3]) +
    icon('download', 968, 31, 28, '#FFFFFF') +
    txt(1012, 54, resume.label, squash(resume.label, 218, 22), '#FFFFFF')
  const top = heading('briefcase', 'Professional experience') + button + line('M34 94H1246', border, 1.6)
  const track = experience
    .slice(1)
    .map(
      (_, i) =>
        `<path d="M48 ${138 + i * 136}v136" pathLength="1" stroke="${q[2]}" stroke-width="3" stroke-dasharray="1" fill="none"${anim(2 + i * 5, 'draw', 5)}/>`,
    )
    .join('')
  return (
    top +
    track +
    experience
      .map((job, i) => {
        const y = 138 + i * 136
        const details = wrap(job.summary, 89)
        if (details.length > 2) throw Error('Shorten the experience summary for ' + job.company)
        const roleX = 86 + job.company.length * 15.6
        return group(
          circle(48, y, 12, card) +
            circle(48, y, 9, q[3]) +
            circle(48, y, 4, i ? card : q[3]) +
            txt(84, y + 8, job.company, 26, text) +
            line(`M${roleX + 15} ${y - 13}v23`, q[2], 2) +
            txt(roleX + 33, y + 7, job.role, squash(job.role, 900 - roleX, 22), text) +
            txt(1244, y + 7, job.dates, 21, q[4], 'end') +
            txt(1244, y + 44, job.mode, 19, secondary, 'end') +
            details.map((s, j) => txt(84, y + 45 + j * 29, s, 19, secondary)).join(''),
          anim(1 + 5 * i, 'rise', 4),
        )
      })
      .join('')
  )
}

// Machine learning is a discipline. Give it a full row below the tool logos.
export const logoTiles = (config) => config.stack.filter((name) => name !== 'Machine Learning')
export const stackHeight = (config) =>
  Math.ceil(logoTiles(config).length / 8) * 153 + 106 + (config.stack.includes('Machine Learning') ? 98 : 0)

function mlRow({ txt, anim, q, text, secondary, border }, config) {
  if (!config.stack.includes('Machine Learning')) return ''
  const y = stackHeight(config) - 120
  const nodes = [
    [65, 23],
    [65, 51],
    [90, 14],
    [90, 37],
    [90, 60],
    [115, 37],
  ]
  let net = ''
  for (const [a, b] of [
    [0, 2],
    [0, 3],
    [0, 4],
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [3, 5],
    [4, 5],
  ]) {
    net += line(`M${nodes[a][0]} ${y + nodes[a][1]}L${nodes[b][0]} ${y + nodes[b][1]}`, q[2], 2)
  }
  net += nodes.map(([x, dy], i) => circle(x, y + dy, 5, i === 5 ? q[4] : q[3])).join('')
  const topics = config.mlTopics.join('  /  ')
  return group(
    rect(34, y - 4, 1212, 84, 16, q[0], ` stroke="${border}" stroke-width="1.3"`) +
      net +
      txt(142, y + 46, 'Machine Learning', 25, text) +
      txt(1218, y + 45, topics, squash(topics, 785, 21), secondary, 'end'),
    anim(14, 'rise', 4),
  )
}

export function stack(c, config) {
  const { heading, q, txt, anim, text, border } = c
  return (
    heading('stack', 'Tech stack') +
    mlRow(c, config) +
    logoTiles(config)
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

export function stats({ heading, txt, anim, q, secondary, text, border }, data) {
  const { year, through, total } = yearToDate(data.days)
  const metrics = [
    ['Commits', data.commits],
    ['PRs', data.prs],
    ['Issues', data.issues],
    ['Stars', data.stars],
    ['Repos', data.repos],
  ]
  const max = Math.log1p(Math.max(1, ...metrics.map(([, v]) => v)))
  return (
    heading('stats', 'GitHub stats', date(through), data.sample) +
    rect(32, 80, 562, 75, 14, q[0]) +
    txt(52, 126, 'Contributions in ' + year, 24, text) +
    txt(571, 131, fmt(total), squash(fmt(total), 193, 38), q[4], 'end') +
    line('M368 182V432', border, 2) +
    metrics
      .map(([label, value], i) => {
        const x = [80, 192, 304, 432, 544][i],
          n = Math.ceil((Math.log1p(value) / max) * 9)
        return (
          repeat(n, (j) =>
            rect(x - 35, 337 - j * 16, 70, 12, 3, q[j === n - 1 ? 4 : 3], anim(i * 1.4 + j, 'drop')),
          ) +
          group(
            txt(x, 341 - n * 16, fmt(value), squash(fmt(value), 100, 26), text, 'middle'),
            anim(i * 1.4 + n, 'rise'),
          ) +
          txt(x, 382, label, 20, secondary, 'middle')
        )
      })
      .join('') +
    txt(192, 428, year + ' to date', 18, secondary, 'middle') +
    txt(488, 428, 'Public repos', 18, secondary, 'middle')
  )
}

export function languages({ heading, txt, anim, q, secondary, text }, data) {
  const langs = percentages(data.languages)
  const colors = [q[3], q[4], q[2], secondary, q[1], text]
  const cells = langs.flatMap(({ n }, i) => Array(n).fill(colors[i]))
  const top = 230 - (langs.length - 1) * 24
  return (
    heading('code', 'Languages', date(data.days.at(-1).date), data.sample) +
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
    txt(313, 428, 'Public non-forks / 1 square = 1% of bytes', 18, secondary, 'middle')
  )
}

export function streak({ heading, txt, anim, q, secondary, text, border }, data) {
  const days = data.days.slice(-365)
  const { longest, current, total } = streaks(data.days)
  const first = data.days.find((d) => d.count > 0)
  const since = first ? date(first.date) + ' - Present' : 'No contributions yet'
  const offset = new Date(days[0].date).getUTCDay()
  const peak = Math.max(1, ...days.map((d) => d.count))
  const longestDates = new Set(longest.filter((d) => d.date >= days[0].date).map((d) => d.date))
  let out =
    heading('streak', 'Contribution calendar') +
    txt(
      850, 54, data.sample ? 'Sample data' : 'Last 365 days / ' + date(days.at(-1).date),
      18, data.sample ? q[4] : secondary, 'end',
    )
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
        ` stroke="${text}" stroke-width="1"` + anim(10 + (step++ * 12) / longestDates.size),
      )
  }
  out +=
    (longestDates.size
      ? square(35, 255, 14, 3, q[4], ` stroke="${text}"`) +
        txt(
          60,
          268,
          longestDates.size === longest.length ? 'Longest streak' : 'Longest streak (visible days)',
          17,
          secondary,
        )
      : txt(35, 268, date(days[0].date) + ' - ' + date(days.at(-1).date), 17, secondary)) +
    txt(655, 268, 'Less', 17, secondary, 'end') +
    repeat(5, (i) => square(668 + i * 26, 252, 19, 4, q[i])) +
    txt(808, 268, 'More', 17, secondary)
  out += line('M887 35V270', border, 2)
  const range = (ds) =>
    ds.length === 1
      ? date(ds[0].date)
      : ds.length
        ? date(ds[0].date, ds[0].date.slice(0, 4) !== ds.at(-1).date.slice(0, 4)) +
          ' - ' +
          date(ds.at(-1).date)
        : 'No active days'
  const entries = [
    ['All-time total', fmt(total), since],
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
            txt(1244, y, v, squash(v, 140, 25), q[4], 'end') +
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
      icon(item.symbol ?? 'repo', 31, 21, 31, q[4]) +
        txt(77, 44, repo, squash(repo, 464, 18), secondary) +
        icon('arrow', 562, 24, 28, q[4]),
      anim(1, 'rise'),
    ) +
    group(
      txt(32, 96, item.name, squash(item.name, 560, 28)) +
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
          anim(7 + i * 2, 'rise'),
        )
      })
      .join('')
  )
}

export function button({ txt, anim, q, text }, item) {
  return group(
    icon(item.name, 26, 28, 34, text) + txt(76, 53, item.name, 23) + icon('arrow', 242, 30, 27, q[4]),
    anim(1, 'rise', 5),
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

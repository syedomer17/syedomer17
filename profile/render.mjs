import { refreshMotion } from './motion.mjs'
import { resumeUrl, resumeBytes } from './resume.mjs'
import { mkdir, readFile, writeFile, readdir, unlink, stat } from 'node:fs/promises'
import { canvas, esc, portrait } from './draw.mjs'
import * as cards from './cards.mjs'
import { sample, calendarYear, yearToDate } from './metrics.mjs'

const file = (path) => new URL(path, import.meta.url)
const config = JSON.parse(await readFile(file('config.json'), 'utf8'))
const { name, role, bio, location, stack, projects, links, about, cycleSeconds } = config
if (cycleSeconds < 10 || cycleSeconds > 14) throw Error('cycleSeconds must be 10 to 14')
const metricKeys = ['stats', 'languages', 'streak']
async function hasPublishedCards() {
  try {
    for (const mode of ['light', 'dark']) {
      const header = await readFile(file('cards/header-' + mode + '.svg'), 'utf8')
      if (!header.includes('>@' + esc(config.username) + '</text>')) return false
      for (const key of metricKeys) {
        const s = await readFile(file('cards/' + key + '-' + mode + '.svg'), 'utf8')
        if (!s.startsWith('<svg ') || s.includes('Sample data')) return false
      }
    }
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}
let data
try {
  data = JSON.parse(await readFile(file('data/github.json'), 'utf8'))
  if (data.login !== config.username) throw Error('Cached account differs. Fetch again before rendering.')
} catch (e) {
  if (e.code !== 'ENOENT') throw e
  data = (await hasPublishedCards()) ? { published: true } : sample()
}
// An older cache may contain rolling counts. Never label those as calendar-year activity.
if (
  !data.published &&
  !data.sample &&
  (!data.historyFrom ||
    !Number.isSafeInteger(data.nonForks) ||
    !Number.isSafeInteger(data.languageBytes) ||
    data.languageBytes !== Object.values(data.languages).reduce((sum, size) => sum + size, 0) ||
    data.window?.from !== calendarYear(Date.parse(data.days.at(-1).date)).from ||
    data.contributions !== yearToDate(data.days).total)
) {
  console.log('Ignoring outdated or inconsistent metrics. Fetch again to refresh the cards.')
  data = (await hasPublishedCards()) ? { published: true } : sample()
}
// An offline build after git pull must not overwrite newer published data
// with a local snapshot. An authenticated build just refreshed the cache.
if (
  process.env.GITHUB_ACTIONS !== 'true' &&
  !data.sample &&
  !data.published &&
  (await hasPublishedCards()) &&
  (await stat(file('data/github.json'))).mtimeMs < (await stat(file('cards/stats-dark.svg'))).mtimeMs
) {
  console.log('Preserving newer published metrics. Run npm run build with GITHUB_TOKEN to update.')
  data = { published: true }
}
if (process.env.GITHUB_ACTIONS === 'true' && (data.sample || data.published))
  throw Error('GitHub Actions must fetch fresh data before publishing metrics.')
await resumeBytes(config)
const photo = await portrait(config.photo)
const note = data.sample ? 'Sample data. ' : ''
const rows = [
  [
    [
      'header',
      420,
      `${name} - ${role} - ${location}. ${bio} ${config.portfolio.label}.`,
      (c, dark) => cards.header(c, config, photo, dark),
      config.portfolio.url,
    ],
  ],
  [
    [
      'about',
      about.length * 84 + 86,
      'About. ' + about.map((a) => a.message).join(' '),
      (c) => cards.about(c, config),
    ],
  ],
  [
    [
      'experience',
      124 + 136 * config.experience.length,
      config.resume.label +
        ' (PDF). Professional experience. ' +
        config.experience
          .map((j) => j.company + ', ' + j.role + ', ' + j.dates + '. ' + j.summary)
          .join(' '),
      (c) => cards.experience(c, config),
      resumeUrl(config),
    ],
  ],
  [
    [
      'projects',
      88,
      'Selected projects',
      (c) => '<g' + c.anim(1, 'rise') + '>' + c.heading('folder', 'Selected projects') + '</g>',
    ],
  ],
  ...Array.from({ length: Math.ceil(projects.length / 2) }, (_, i) =>
    projects
      .slice(2 * i, 2 * i + 2)
      .map((item, j) => [
        'project-' + (2 * i + j + 1),
        300,
        item.name + '. ' + item.description,
        (c) => cards.project(c, item),
        item.url,
      ]),
  ),
  [['stack', cards.stackHeight(config), 'Tech stack. ' + stack.join(', '), (c) => cards.stack(c, config)]],
  [
    [
      'stats',
      462,
      note +
        'Year-to-date contributions, commits, pull requests and issues. Current public repositories and stars received.',
      (c) => cards.stats(c, data),
    ],
    [
      'languages',
      462,
      note + 'Languages by byte count across owned public repositories, excluding forks.',
      (c) => cards.languages(c, data),
    ],
  ],
  [
    [
      'streak',
      306,
      note +
        'GitHub contributions over the last 365 days, all-time total, current streak and all-time longest streak.',
      (c) => cards.streak(c, data),
    ],
  ],
  links.map((item) => [
    'link-' + item.name.toLowerCase(),
    90,
    item.name + ' - ' + item.url,
    (c) => cards.button(c, item),
    item.url,
  ]),
  [['footer', 96, 'git push origin main - Everything up-to-date', cards.footer]],
]

await mkdir(file('cards/'), { recursive: true })
const generated = new Set()
const markup = []
for (const row of rows) {
  const pictures = []
  for (const [key, height, alt, draw, href] of row) {
    const width = key.startsWith('link-') ? 23 : row.length > 1 || key.startsWith('project-') ? 49 : 100
    const w = { 100: 1280, 49: 626, 23: 294 }[width]
    if (href && !['https:', 'mailto:'].includes(new URL(href).protocol)) throw Error('Invalid link')
    for (const mode of ['light', 'dark']) {
      const filename = key + '-' + mode + '.svg'
      generated.add(filename)
      if (data.published && metricKeys.includes(key)) {
        const path = file('cards/' + filename)
        const old = await readFile(path, 'utf8')
        const updated = refreshMotion(old, cycleSeconds)
        if (old !== updated) await writeFile(path, updated)
        continue
      }
      const c = canvas(config.themes[mode], w, height, alt, cycleSeconds)
      const svg = await c.svg(draw(c, mode === 'dark'))
      await writeFile(file('cards/' + filename), svg)
    }
    // Whitespace inside a linked picture can show up as a tiny blue underline.
    const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${key}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${key}-light.svg"><img width="${width}%" src="./profile/cards/${key}-light.svg" alt="${esc(alt)}"></picture>`
    pictures.push(href ? `<a href="${esc(href)}">${picture}</a>` : picture)
  }
  markup.push('<p align="center">\n' + pictures.join(' ') + '\n</p>')
}
for (const filename of await readdir(file('cards/'))) {
  if (/^(project-\d+|link-[\w-]+)-(light|dark)\.svg$/.test(filename) && !generated.has(filename))
    await unlink(file('cards/' + filename))
}
await writeFile(file('../README.md'), markup.join('\n\n') + '\n')
console.log(
  `Rendered ${generated.size} SVGs and README.md with ${data.sample ? 'labeled sample' : data.published ? 'last published GitHub' : 'fresh GitHub'} data.`,
)

import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises'
import { canvas, esc, portrait } from './draw.mjs'
import * as cards from './cards.mjs'
import { sample } from './metrics.mjs'

const file = (path) => new URL(path, import.meta.url)
const config = JSON.parse(await readFile(file('config.json'), 'utf8'))
const { name, role, bio, location, stack, projects, links, about, cycleSeconds } = config
if (cycleSeconds < 10 || cycleSeconds > 14) throw Error('cycleSeconds must be 10 to 14')
let data
try {
  data = JSON.parse(await readFile(file('data/github.json'), 'utf8'))
  if (data.login !== config.username) throw Error('Cached account differs. Fetch again before rendering.')
} catch (e) {
  if (e.code !== 'ENOENT') throw e
  data = sample()
}
const pixels = await portrait(config.photo)
const note = data.sample ? 'Sample data. ' : ''
const rows = [
  [
    [
      'header',
      420,
      `${name} - ${role} - ${location}. ${bio}`,
      (c, dark) => cards.header(c, config, pixels, dark),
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
      'stack',
      Math.ceil(stack.length / 8) * 153 + 106,
      'Tech stack. ' + stack.join(', '),
      (c) => cards.stack(c, config),
    ],
  ],
  [
    [
      'stats',
      462,
      note +
        'GitHub stats. Commits, pull requests and issues in the last year, public stars and repositories.',
      (c) => cards.stats(c, data),
    ],
    [
      'languages',
      462,
      note + 'Language breakdown by size across original public repositories.',
      (c) => cards.languages(c, data),
    ],
  ],
  [
    [
      'streak',
      306,
      note +
        'GitHub contribution calendar for the past 365 days, total contributions, current streak and longest streak.',
      (c) => cards.streak(c, data),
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
      const c = canvas(config.themes[mode], w, height, alt, cycleSeconds)
      const svg = await c.svg(draw(c, mode === 'dark'))
      const filename = key + '-' + mode + '.svg'
      await writeFile(file('cards/' + filename), svg)
      generated.add(filename)
    }
    const picture = `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${key}-dark.svg">\n  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${key}-light.svg">\n  <img width="${width}%" src="./profile/cards/${key}-light.svg" alt="${esc(alt)}">\n</picture>`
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
  `Rendered ${generated.size} SVGs and README.md with ${data.sample ? 'labeled sample' : 'GitHub'} data.`,
)

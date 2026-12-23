import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { XMLValidator } from 'fast-xml-parser'
import sharp from 'sharp'
import { esc } from './draw.mjs'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
const config = JSON.parse(await read('config.json'))
const doc = await read('../README.md')
const files = (await readdir(new URL('cards/', import.meta.url))).filter((f) => f.endsWith('.svg'))
const count = 8 + config.projects.length + config.links.length
assert.equal(files.length, 2 * count)
assert.equal(doc.match(/<img width="(?:100|49|23)%" src="[^"]+" alt="[^"]+">/g)?.length, count)
assert.equal(doc.match(/<picture>/g)?.length, count)
assert.equal(doc.match(/prefers-color-scheme: (dark|light)/g)?.length, 2 * count)
for (const item of [config.portfolio, ...config.projects, ...config.links])
  assert(doc.includes('<a href="' + esc(item.url) + '"><picture>'))
assert(!/<picture>\s|\s<\/picture>|>\s+<img/.test(doc), 'Whitespace inside linked images')
assert(doc.includes('href="' + esc(config.portfolio.url) + '"><picture><source'))
for (const f of files) {
  assert(doc.includes('./profile/cards/' + f + '"'), f + ' is missing from README')
  const s = await read('cards/' + f)
  assert.deepEqual(XMLValidator.validate(s), true, f)
  assert(
    !/<(?:script|foreignObject|a|animate|iframe)\b|\bon\w+=|@import|url\((?!data:font\/woff2;base64,|#frame\))|\b(?:NaN|undefined|Infinity)\b/i.test(
      s,
    ),
    f,
  )
  const embedded = [...s.matchAll(/\bhref="data:image\/jpeg;base64,([A-Za-z0-9+/=]+)"/g)]
  const expected = f.startsWith('header-') && config.photo.mode !== 'pixels' ? 1 : 0
  assert.equal(embedded.length, expected, f)
  assert.equal((s.match(/\bhref\s*=/gi) ?? []).length, expected, f)
  assert.equal((s.match(/<image\b/g) ?? []).length, expected, f)
  for (const [, payload] of embedded) {
    const metadata = await sharp(Buffer.from(payload, 'base64')).metadata()
    assert.equal(metadata.format, 'jpeg')
    assert(metadata.width >= 352 && metadata.height >= 352)
  }
  for (const marker of [
    '<title>',
    '@keyframes',
    'prefers-reduced-motion:reduce',
    'animation:none',
    'data:font/woff2;base64,d09GMg',
    ' infinite',
  ])
    assert(s.includes(marker), f + ' lacks ' + marker)
  const info = await sharp(Buffer.from(s)).metadata()
  assert.equal(info.format, 'svg')
  if (f.startsWith('header-')) assert.deepEqual([info.width, info.height], [1280, 420])
  if (f.startsWith('languages-')) assert.equal(s.match(/width="24" height="24"/g)?.length, 100)
  if (/^(stats|languages|streak)-/.test(f))
    assert.equal(s.includes('Sample data'), doc.includes('alt="Sample data.'), f)
}
console.log(
  'Verified ' +
    files.length +
    ' self-contained SVGs, ' +
    count +
    ' pictures, both themes and all card links.',
)

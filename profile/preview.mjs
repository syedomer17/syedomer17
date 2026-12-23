import { resumeUrl, resumeBytes } from './resume.mjs'
import { createServer } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8')
async function preview() {
  const config = JSON.parse(await read('profile/config.json'))
  const pdf = (await resumeBytes(config)).toString('base64')
  const source = (await read('README.md')).replace(
    'href="' + resumeUrl(config) + '"',
    'download="' + config.resume.file + '" href="data:application/pdf;base64,' + pdf + '"',
  )
  const sections = []
  for (const theme of ['light', 'dark']) {
    let html = source.replace(/<source [^>]*>/g, '').replaceAll('-light.svg', '-' + theme + '.svg')
    for (const [path] of html.matchAll(/\.\/profile\/cards\/[\w-]+\.svg/g)) {
      const data = Buffer.from(await read(path)).toString('base64')
      html = html.replace(path, 'data:image/svg+xml;base64,' + data)
    }
    sections.push(`<section id="${theme}"><main>${html}</main></section>`)
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GitHub profile preview</title><style>
*{box-sizing:border-box}body{margin:0;font:16px system-ui;background:#101216}
nav{position:sticky;top:0;z-index:1;padding:16px 8px;text-align:center;background:#101216;color:white}
nav a{color:#ffb3b0;margin:0 14px;text-decoration:none}
section{padding:24px 12px;scroll-margin-top:54px}#light{background:white;color:#1f2328;--line:#d1d9e0}#dark{background:#0d1117;color:white;--line:#3d444d}
main{max-width:896px;margin:auto;border:1px solid var(--line);border-radius:8px;padding:clamp(7px,2.5vw,32px)}
p{line-height:0;font-size:min(1.6vw,16px);margin:0 0 clamp(6px,1.65vw,16px)}p:last-child{margin-bottom:0}img{vertical-align:middle;height:auto}a{text-decoration:none}
</style></head><body><nav>README.md &nbsp; <a href="#light">Light</a><a href="#dark">Dark</a></nav>${sections.join('')}</body></html>`
}
if (process.argv[2] === '--export') {
  await writeFile(resolve(process.argv[3] ?? 'preview.html'), await preview())
} else {
  const port = Number(process.env.PORT || 4173)
  createServer(async (req, res) => {
    if (req.url !== '/') return res.writeHead(404).end()
    try {
      res
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        .end(await preview())
    } catch (e) {
      console.error(e)
      res.destroy()
    }
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'))
}

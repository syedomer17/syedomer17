import { readFile } from 'node:fs/promises'

// GitHub gets a raw file URL. The offline preview embeds the same bytes.
export function resumeUrl({ username, resume }) {
  if (!/^[a-z0-9_-]+\.pdf$/i.test(resume.file)) throw Error('Use a PDF filename in profile/assets')
  if (!/^[a-z0-9._-]+$/i.test(resume.branch)) throw Error('Invalid resume branch')
  const owner = encodeURIComponent(username)
  return `https://github.com/${owner}/${owner}/raw/refs/heads/${resume.branch}/profile/assets/${resume.file}?download=1`
}
export async function resumeBytes(config) {
  resumeUrl(config)
  const pdf = await readFile(new URL('assets/' + config.resume.file, import.meta.url))
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-')) || !pdf.subarray(-1024).includes('%%EOF'))
    throw Error('Invalid or incomplete resume PDF')
  return pdf
}

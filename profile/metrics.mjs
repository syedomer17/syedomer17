export const dayMS = 86400000
export const iso = (time) => new Date(time).toISOString().slice(0, 10)
export function trailingWindow(now = Date.now()) {
  const end = iso(now)
  return { from: iso(Date.parse(end) - 364 * dayMS) + 'T00:00:00Z', to: end + 'T23:59:59Z' }
}

// GitHub's calendar-year view starts on January 1, even on leap years.
export function calendarYear(now = Date.now()) {
  const end = iso(now)
  return { from: end.slice(0, 4) + '-01-01T00:00:00Z', to: end + 'T23:59:59Z' }
}

export function yearToDate(days) {
  const through = days.at(-1).date
  const year = through.slice(0, 4)
  const total = days.reduce((sum, d) => (d.date.slice(0, 4) === year ? sum + d.count : sum), 0)
  return { year, through, total }
}

export function streaks(days) {
  let run = [],
    longest = []
  // The final calendar date is still open at fetch time. Keep yesterday's
  // streak until that date closes, without assigning any activity to today.
  const end = days.at(-1)
  const previous = days.at(-2)
  const pending = end?.count === 0 && previous && Date.parse(end.date) - Date.parse(previous.date) === dayMS
  for (const day of pending ? days.slice(0, -1) : days) {
    const last = run.at(-1)
    if (!day.count || (last && Date.parse(day.date) - Date.parse(last.date) !== dayMS)) run = []
    if (day.count) run.push(day)
    if (run.length > longest.length) longest = run
  }
  return { longest, current: run, total: days.reduce((sum, d) => sum + d.count, 0) }
}

// Largest remainder apportionment guarantees 100 cells, including ties.
export function percentages(bytes) {
  const items = Object.entries(bytes)
    .filter(([, v]) => v > 0)
    .sort(([a, x], [b, y]) => Number(a === 'Other') - Number(b === 'Other') || y - x || a.localeCompare(b))
  const total = items.reduce((sum, [, v]) => sum + v, 0)
  if (!total) return []
  if (items.length > 6) items.push(['Other', items.splice(5).reduce((s, [, v]) => s + v, 0)])
  const shares = items.map(([name, v]) => ({
    name,
    n: Math.floor((v * 100) / total),
    rem: (v * 100) % total,
  }))
  const left = 100 - shares.reduce((s, x) => s + x.n, 0)
  for (const item of [...shares].sort((a, b) => b.rem - a.rem).slice(0, left)) item.n++
  return shares.filter((x) => x.n)
}

// Deterministic fixture. Never saved to github.json or treated as a successful fetch.
export function sample() {
  const start = Date.parse('2025-01-01')
  let seed = 7181
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const days = Array.from({ length: 365 }, (_, i) => ({
    date: iso(start + i * dayMS),
    count: rand() > 0.32 || (i > 150 && i < 193) || i > 358 ? 1 + Math.floor(rand() ** 2 * 13) : 0,
  }))
  return {
    sample: true,
    commits: 842,
    prs: 58,
    issues: 24,
    stars: 126,
    repos: 67,
    followers: 114,
    languages: { TypeScript: 42, JavaScript: 25, Python: 13, Go: 9, HTML: 7, Other: 4 },
    days,
  }
}

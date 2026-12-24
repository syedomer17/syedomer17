import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dayMS,
  iso,
  percentages,
  sample,
  streaks,
  trailingWindow,
  calendarYear,
  yearToDate,
} from './metrics.mjs'
import { collect, collectCalendar } from './fetch.mjs'

test('streaks cross New Year, reset after gaps, and handle zero days', () => {
  const days = [2, 0, 1, 3, 2, 0, 4, 1].map((count, i) => ({
    date: iso(Date.parse('2024-12-28') + dayMS * i),
    count,
  }))
  assert.deepEqual(streaks(days), { longest: days.slice(2, 5), current: days.slice(-2), total: 13 })
  assert.deepEqual(streaks(days.slice(0, 6)).current, days.slice(2, 5))
  assert.equal(streaks([days[2], days[4]]).longest.length, 1)
  assert.equal(streaks([]).total, 0)
})
test('rounding preserves 100 squares, even with ties and grouped languages', () => {
  assert.deepEqual(percentages({}), [])
  assert.deepEqual(
    percentages({ c: 1, b: 1, a: 1 }).map((x) => x.n),
    [34, 33, 33],
  )
  for (let n = 1; n < 40; n++) {
    const groups = percentages(Object.fromEntries(Array.from({ length: n }, (_, k) => ['L' + k, k + 1])))
    assert(groups.length <= 6)
    assert.equal(
      groups.reduce((s, x) => s + x.n, 0),
      100,
    )
  }
})
test('365 dates including leap day', () => {
  const dates = trailingWindow(Date.parse('2024-03-01'))
  assert.equal(dates.from, '2023-03-03T00:00:00Z')
  assert.equal(dates.to, '2024-03-01T23:59:59Z')
})
test('GraphQL pagination covers owned public repos and all language pages, excluding fork bytes', async () => {
  const days = sample().days
  const pageInfo = { hasNextPage: false, endCursor: null }
  const next = { hasNextPage: true, endCursor: 'next' }
  const lang = (size, info) => ({
    totalCount: 2,
    totalSize: 31,
    edges: [{ node: { name: info.hasNextPage ? 'Go' : 'Python' }, size }],
    pageInfo: info,
  })
  const request = async (q, v) => {
    if (q.includes('query Profile'))
      return {
        user: {
          createdAt: '2025-01-01T12:13:14Z',
          followers: { totalCount: 5 },
          contributionsCollection: {
            contributionYears: [2025],
            totalCommitContributions: 9,
            totalPullRequestContributions: 3,
            totalIssueContributions: 2,
            contributionCalendar: {
              totalContributions: streaks(days).total,
              weeks: [
                { contributionDays: days.map((d) => ({ date: d.date, contributionCount: d.count })) },
              ],
            },
          },
        },
      }
    if (q.includes('query Languages')) {
      assert.equal(v.after, 'next')
      return { node: { languages: lang(11, pageInfo) } }
    }
    assert.match(q, /privacy:PUBLIC/)
    return {
      user: {
        repositories: {
          totalCount: 2,
          pageInfo: v.after ? pageInfo : next,
          nodes: [
            { id: v.after ? 'R2' : 'R1', isFork: !!v.after, stargazerCount: 3, languages: lang(20, next) },
          ],
        },
      },
    }
  }
  const data = await collect('test', request, Date.parse('2025-12-31'))
  assert.equal(data.nonForks, 1)
  assert.equal(data.languageBytes, 31)
  assert.equal(data.languages.Go, 20)
  assert.equal(data.languages.Python, 11)
  assert.equal(data.contributions, streaks(days).total)
  assert.equal(data.repos, 2)
  assert.equal(data.stars, 6)
  assert.equal(data.followers, 5)
  assert.deepEqual(data.days, days)
  assert.deepEqual([data.commits, data.prs, data.issues], [9, 3, 2])
  await assert.rejects(
    collect(
      'test',
      async (q, v) => {
        const r = await request(q, v)
        if (q.includes('query Repos')) r.user.repositories.nodes[0].languages.totalSize++
        return r
      },
      Date.parse('2025-12-31'),
    ),
    /Incomplete language data/,
  )
  await assert.rejects(collect('test', request, Date.parse('2026-12-30')), /Incomplete/)
})

function calendarPage({ from, to }, value = () => 1) {
  const start = Date.parse(from)
  const n = Math.floor((Date.parse(to) - start) / dayMS) + 1
  // Include adjacent padding dates as a guard against double counting.
  const contributionDays = Array.from({ length: n + 2 }, (_, i) => {
    const date = iso(start + (i - 1) * dayMS)
    return { date, contributionCount: value(date) }
  })
  return { contributionCalendar: { weeks: [{ contributionDays }] } }
}
test('lifetime contributions and streaks span multiple windows and include leap day once', async () => {
  const window = trailingWindow(Date.parse('2026-01-02'))
  const count = (d) => (d === '2024-02-29' ? 4 : 1)
  const user = {
    createdAt: '2024-01-01T02:00:00Z',
    contributionsCollection: {
      contributionYears: [2026, 2025, 2024],
      ...calendarPage(window, count),
    },
  }
  const requests = []
  const result = await collectCalendar('test', user, window, async (q, args) => {
    assert.match(q, /query History/)
    requests.push(args)
    return { user: { contributionsCollection: calendarPage(args, count) } }
  })
  assert.equal(requests.length, 2)
  assert.equal(result.historyFrom, '2024-01-01')
  assert.equal(result.days.length, 733)
  assert.equal(new Set(result.days.map((d) => d.date)).size, 733)
  assert.equal(result.days.at(-1).date, '2026-01-02')
  const metrics = streaks(result.days)
  assert.equal(metrics.total, 736)
  assert.equal(metrics.longest.length, 733)
  assert.equal(metrics.current.length, 733)
  assert.equal(streaks(result.days.slice(-365)).total, 365)
})
test('history rejects a missing date, duplicate date or missing count', async () => {
  const window = trailingWindow(Date.parse('2025-06-01'))
  const user = {
    createdAt: '2024-01-01T12:00:00Z',
    contributionsCollection: {
      contributionYears: [2025, 2024],
      ...calendarPage(window),
    },
  }
  for (const damage of [
    (d) => d.splice(3, 1),
    (d) => (d[3] = d[2]),
    (d) => (d[3].contributionCount = null),
  ]) {
    await assert.rejects(
      collectCalendar('test', user, window, async (q, args) => {
        const contributionsCollection = calendarPage(args)
        damage(contributionsCollection.contributionCalendar.weeks[0].contributionDays)
        return { user: { contributionsCollection } }
      }),
      /Incomplete/,
    )
  }
})
test('new accounts and empty calendars do not require extra pages', async () => {
  const window = trailingWindow(Date.parse('2026-07-12'))
  const user = {
    createdAt: '2026-07-10T05:45:00Z',
    contributionsCollection: {
      contributionYears: [],
      ...calendarPage(window, () => 0),
    },
  }
  const data = await collectCalendar('test', user, window, () => assert.fail('unnecessary query'))
  assert.deepEqual(streaks(data.days), { total: 0, longest: [], current: [] })
})

test('calendar years start on January 1 and include every leap-year date', () => {
  assert.equal(calendarYear(Date.parse('2024-12-31')).from, '2024-01-01T00:00:00Z')
  const days = Array.from({ length: 366 }, (_, i) => ({
    date: iso(Date.parse('2024-01-01') + i * dayMS),
    count: 1,
  }))
  assert.equal(yearToDate(days).total, 366)
  days.push({ date: '2025-01-01', count: 4 })
  assert.deepEqual(yearToDate(days), { year: '2025', through: '2025-01-01', total: 4 })
  assert.equal(streaks(days).total, 370)
})

test('the headline uses calendar contributions, independent of commits and earlier activity', async () => {
  const now = Date.parse('2026-01-03T13:00:00Z')
  const request = async (q, v) => {
    if (q.includes('query Profile')) {
      assert.deepEqual(v, { login: 'test', from: '2026-01-01T00:00:00Z', to: '2026-01-03T23:59:59Z' })
      assert.match(q, /contributionCalendar\s*\{\s*totalContributions/)
      const page = calendarPage(v, () => 8)
      page.contributionCalendar.totalContributions = 24
      return {
        user: {
          createdAt: '2025-10-01T05:00:00Z',
          followers: { totalCount: 10 },
          contributionsCollection: {
            ...page,
            contributionYears: [2026, 2025],
            totalCommitContributions: 5,
            totalPullRequestContributions: 2,
            totalIssueContributions: 0,
          },
        },
      }
    }
    if (q.includes('query History')) return { user: { contributionsCollection: calendarPage(v, () => 1) } }
    return { user: { repositories: { totalCount: 0, nodes: [], pageInfo: { hasNextPage: false } } } }
  }
  const data = await collect('test', request, now)
  assert.equal(data.contributions, 24)
  assert.equal(data.commits, 5)
  assert.equal(data.days.length, 368)
  assert.equal(streaks(data.days).total, 389)
  const { canvas } = await import('./draw.mjs')
  const { stats } = await import('./cards.mjs')
  const cfg = (await import('./config.json', { with: { type: 'json' } })).default
  for (const theme of Object.values(cfg.themes)) {
    const c = canvas(theme, 626, 462, 'Stats', 12)
    const markup = stats(c, data)
    assert.match(markup, />Contributions in 2026<\/text>.*?>24<\/text>/)
    assert.match(markup, />5<\/text>.*?>Commits<\/text>/)
  }
  await assert.rejects(
    collect(
      'test',
      async (q, v) => {
        const r = await request(q, v)
        if (q.includes('query Profile'))
          r.user.contributionsCollection.contributionCalendar.totalContributions = 25
        return r
      },
      now,
    ),
    /calendar total differs/,
  )
})

test('an open day never adds a contribution or prematurely ends a streak', () => {
  const days = [0, 6, 0].map((count, i) => ({ date: '2026-12-' + (22 + i), count }))
  const early = streaks(days)
  assert.deepEqual(early.current, [days[1]])
  assert.equal(early.total, 6)
  assert.equal(early.longest.length, 1)
  assert.equal(streaks([...days, { date: '2026-12-25', count: 0 }]).current.length, 0)
  assert.equal(streaks([days[1], { date: '2026-12-25', count: 0 }]).current.length, 0)
  days[2].count = 1
  assert.deepEqual(streaks(days).current, days.slice(1))
  assert.equal(streaks(days).total, 7)
  const next = [...days, { date: '2026-12-25', count: 0 }]
  assert.deepEqual(streaks(next).current, days.slice(1))
  assert.equal(streaks([...next, { date: '2026-12-26', count: 1 }]).current.length, 1)
})

test('render the actual streak range and language snapshot date in both themes', async () => {
  const { canvas } = await import('./draw.mjs')
  const { streak, languages } = await import('./cards.mjs')
  const cfg = (await import('./config.json', { with: { type: 'json' } })).default
  const days = [{ date: '2026-12-23', count: 6 }, { date: '2026-12-24', count: 1 }]
  for (const theme of Object.values(cfg.themes)) {
    const card = streak(canvas(theme, 1280, 306, 'Calendar', 12), { days })
    assert.match(card, />Current streak<.*?>2d<.*?>23 Dec - 24 Dec 2026</)
    const lang = languages(canvas(theme, 626, 462, 'Languages', 12), {
      days, languages: { TypeScript: 301, Go: 99 },
    })
    assert.match(lang, />24 Dec 2026<.*?>TypeScript<.*?>75%<.*?>Go<.*?>25%</)
    assert.match(lang, /Public non-forks/)
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { dayMS, iso, percentages, sample, streaks, yearWindow } from './metrics.mjs'
import { collect } from './fetch.mjs'

test('streaks cross New Year, reset after gaps, and handle zero days', () => {
  const days = [2, 0, 1, 3, 2, 0, 4, 1].map((count, i) => ({
    date: iso(Date.parse('2024-12-28') + dayMS * i),
    count,
  }))
  assert.deepEqual(streaks(days), { longest: days.slice(2, 5), current: days.slice(-2), total: 13 })
  assert.equal(streaks(days.slice(0, 6)).current.length, 0)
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
  const dates = yearWindow(Date.parse('2024-03-01'))
  assert.equal(dates.from, '2023-03-03T00:00:00Z')
  assert.equal(dates.to, '2024-03-01T23:59:59Z')
})
test('GraphQL pagination covers owned public repos and all language pages, excluding fork bytes', async () => {
  const days = sample().days
  const pageInfo = { hasNextPage: false, endCursor: null }
  const next = { hasNextPage: true, endCursor: 'next' }
  const lang = (size, info) => ({ edges: [{ node: { name: 'Go' }, size }], pageInfo: info })
  const request = async (q, v) => {
    if (q.includes('query Profile'))
      return {
        user: {
          followers: { totalCount: 5 },
          contributionsCollection: {
            totalCommitContributions: 9,
            totalPullRequestContributions: 3,
            totalIssueContributions: 2,
            contributionCalendar: {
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
          nodes: [{ id: 'R', isFork: !!v.after, stargazerCount: 3, languages: lang(20, next) }],
        },
      },
    }
  }
  const data = await collect('test', request, Date.parse('2025-12-31'))
  assert.equal(data.languages.Go, 31)
  assert.equal(data.repos, 2)
  assert.equal(data.stars, 6)
  assert.equal(data.followers, 5)
  assert.deepEqual(data.days, days)
  assert.deepEqual([data.commits, data.prs, data.issues], [9, 3, 2])
  await assert.rejects(collect('test', request, Date.parse('2026-12-30')), /Incomplete/)
})

import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { yearWindow, dayMS, iso } from './metrics.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const languageFields = `edges {size node {name}} pageInfo {hasNextPage endCursor}`
const overview = `query Profile($login:String!, $from:DateTime!, $to:DateTime!) {
  user(login:$login) {
    createdAt
    followers {totalCount}
    contributionsCollection(from:$from, to:$to) {
      contributionYears
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`
const history = `query History($login:String!, $from:DateTime!, $to:DateTime!) {
  user(login:$login) {
    contributionsCollection(from:$from, to:$to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`
const repositories = `query Repos($login:String!, $after:String) {
  user(login:$login) {
    repositories(first:50,after:$after,privacy:PUBLIC,ownerAffiliations:[OWNER],orderBy:{field:NAME,direction:ASC}) {
      totalCount pageInfo {hasNextPage endCursor}
      nodes {id isFork stargazerCount languages(first:50,orderBy:{field:SIZE,direction:DESC}) {${languageFields}}}
    }
  }
}`
const moreLanguages = `query Languages($id:ID!, $after:String!) {
  node(id:$id) { ... on Repository {
    languages(first:50,after:$after,orderBy:{field:SIZE,direction:DESC}) {${languageFields}}
  }}
}`

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  })
  if (!response.ok) throw Error('GitHub GraphQL HTTP ' + response.status)
  const { data, errors } = await response.json()
  if (errors?.length) throw Error(errors.map((e) => e.message).join('\n'))
  return data
}

// A weekly calendar may have padding outside the requested inclusive dates.
// Reject missing or repeated dates instead of publishing a partial lifetime total.
function readDays(collection, window) {
  const start = Date.parse(window.from)
  const end = Date.parse(window.to)
  const expected = Math.floor((end - start) / dayMS) + 1
  const days = collection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date >= window.from.slice(0, 10) && d.date <= window.to.slice(0, 10))
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date))
  if (
    days.length !== expected ||
    days.some((d, i) => d.date !== iso(start + i * dayMS) || !Number.isSafeInteger(d.count) || d.count < 0)
  )
    throw Error('Incomplete GitHub contribution calendar. Keeping the last successful render.')
  return days
}

export async function collectCalendar(login, user, window, request) {
  const recent = user.contributionsCollection
  const chunks = [readDays(recent, window)]
  const firstYear = Math.min(new Date(user.createdAt).getUTCFullYear(), ...recent.contributionYears)
  if (!Number.isInteger(firstYear) || firstYear < 1) throw Error('Invalid contribution history start')
  const firstDate = Date.UTC(firstYear, 0, 1)
  // The overview already includes the latest 365 days. Walk backwards in
  // disjoint UTC windows so leap days and year boundaries count exactly once.
  let until = Date.parse(window.from)
  while (until > firstDate) {
    const start = Math.max(firstDate, until - 365 * dayMS)
    const range = { from: iso(start) + 'T00:00:00Z', to: iso(until - dayMS) + 'T23:59:59Z' }
    const page = await request(history, { login, ...range })
    chunks.push(readDays(page.user.contributionsCollection, range))
    until = start
  }
  const days = chunks.reverse().flat()
  return { historyFrom: days[0].date, days }
}

export async function collect(login, request = graphql, now = Date.now()) {
  const window = yearWindow(now)
  const { user } = await request(overview, { login, ...window })
  if (!user) throw Error('No GitHub user found for ' + login)
  const c = user.contributionsCollection
  const { days, historyFrom } = await collectCalendar(login, user, window, request)
  let after = null,
    stars = 0,
    repos = 0
  const languages = Object.create(null)
  do {
    const page = (await request(repositories, { login, after })).user.repositories
    for (const repo of page.nodes) {
      repos++
      stars += repo.stargazerCount
      if (repo.isFork) continue
      let langs = repo.languages
      while (true) {
        for (const { node, size } of langs.edges) languages[node.name] = (languages[node.name] ?? 0) + size
        if (!langs.pageInfo.hasNextPage) break
        langs = (await request(moreLanguages, { id: repo.id, after: langs.pageInfo.endCursor })).node
          .languages
      }
    }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
    if (!after && repos !== page.totalCount) throw Error('Incomplete public repository list')
  } while (after)
  return {
    login,
    window,
    historyFrom,
    days,
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    stars,
    repos,
    followers: user.followers.totalCount,
    languages,
  }
}

async function main() {
  if (!process.env.GITHUB_TOKEN?.trim()) {
    console.log(
      'No GITHUB_TOKEN. Skipping fetch. Render will use cached data, published cards or labeled samples.',
    )
    return
  }
  const config = JSON.parse(await readFile(join(root, 'config.json'), 'utf8'))
  const data = await collect(config.username)
  await mkdir(join(root, 'data'), { recursive: true })
  const target = join(root, 'data/github.json')
  await writeFile(target + '.tmp', JSON.stringify(data, null, 2) + '\n')
  await rename(target + '.tmp', target)
  console.log('Updated public data for ' + config.username)
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()

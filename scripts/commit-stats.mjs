// Reads the contribution graph since the GitHub account was created and draws
// one stats card (stats-card.mjs) in a light and a dark version: commits per
// year, streaks and the busiest weekday (habits.mjs), and this year's top
// repositories and languages (review.mjs), and commits made with AI (ai.mjs).
//
//   GH_TOKEN=... node scripts/commit-stats.mjs
//   COMMITS_JSON=sample.json node scripts/commit-stats.mjs   # render from a file
//
// The counts come from the contribution graph (totalCommitContributions).
// Private commits are counted only when the token belongs to the account.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { aiCommits } from './ai.mjs'
import { habits } from './habits.mjs'
import { REVIEW_QUERY, reviewData } from './review.mjs'
import { renderCard } from './stats-card.mjs'

const USER = 'hunghg255'
const OUT_DIR = new URL('../assets/', import.meta.url)

async function graphql(query) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
  if (!token) throw new Error('GH_TOKEN or GITHUB_TOKEN is required')
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'readme-stats' },
      body: JSON.stringify({ query }),
    })
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 5000 * attempt))
      continue
    }
    const body = await res.json()
    if (!res.ok || body.errors) throw new Error(`GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`)
    return body.data
  }
}

// The avatar is embedded: GitHub doesn't load images an SVG links to.
async function dataUri(url) {
  try {
    const res = await fetch(url)
    if (res.ok) {
      const type = res.headers.get('content-type') ?? 'image/png'
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
    }
  } catch {}
  const local = await readFile(new URL('../img/me.jpeg', import.meta.url))
  return `data:image/jpeg;base64,${local.toString('base64')}`
}

async function fetchCounts() {
  const { user } = await graphql(`{ user(login: "${USER}") { createdAt name avatarUrl(size: 160) } }`)
  const now = new Date()
  const first = new Date(user.createdAt).getUTCFullYear()
  const last = now.getUTCFullYear()
  const parts = []
  for (let year = first; year <= last; year++) {
    const to = year === last ? now.toISOString() : `${year}-12-31T23:59:59Z`
    parts.push(`y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${to}") { totalCommitContributions contributionCalendar { weeks { contributionDays { date contributionCount } } } }`)
  }
  const data = await graphql(`{ user(login: "${USER}") { ${parts.join('\n')} } }`)
  const review = await graphql(REVIEW_QUERY(USER, last, now.toISOString()))
  return {
    createdAt: user.createdAt,
    name: user.name,
    avatar: await dataUri(user.avatarUrl),
    review: reviewData(review, USER),
    ai: await aiCommits(USER, last, process.env.GH_TOKEN || process.env.GITHUB_TOKEN),
    years: Object.entries(data.user).map(([key, value]) => ({
      year: Number(key.slice(1)),
      commits: value.totalCommitContributions,
    })),
    days: Object.values(data.user).flatMap((value) =>
      value.contributionCalendar.weeks.flatMap((w) =>
        w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })),
      ),
    ),
  }
}

const data = process.env.COMMITS_JSON
  ? JSON.parse(await readFile(process.env.COMMITS_JSON, 'utf8'))
  : await fetchCounts()

const updated = new Date().toISOString().slice(0, 10)
const h = habits(data.days, updated)
await mkdir(OUT_DIR, { recursive: true })
for (const theme of ['light', 'dark']) {
  await writeFile(new URL(`stats-${theme}.svg`, OUT_DIR), renderCard(data, h, theme, { user: USER, updated }))
}
console.log(data.years.map((d) => `${d.year}: ${d.commits}`).join(', '))
console.log(`streak ${h.current.length}, longest ${h.longest.length}, active ${h.active}, weekdays ${h.weekdays}`)
console.log(JSON.stringify(data.ai))
console.log((data.review ?? []).slice(0, 5).map((r) => `${r.name ?? 'private'}: ${r.commits}`).join(', '))

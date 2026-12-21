// Counts commits per year, from the year the GitHub account was created until
// now, and draws them as an SVG bar chart in a light and a dark version. A
// second card (habits-card.mjs) shows streaks and the busiest weekday, a third
// (review-card.mjs) this year's top repositories and languages.
//
//   GH_TOKEN=... node scripts/commit-stats.mjs
//   COMMITS_JSON=sample.json node scripts/commit-stats.mjs   # render from a file
//
// The counts come from the contribution graph (totalCommitContributions).
// Private commits are counted only when the token belongs to the account.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { habits, renderHabits } from './habits-card.mjs'
import { REVIEW_QUERY, renderReview, reviewData } from './review-card.mjs'

const USER = 'hunghg255'
const OUT_DIR = new URL('../assets/', import.meta.url)

const THEMES = {
  light: {
    bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#59636e', grid: '#eaeef2',
    from: '#9be9a8', to: '#216e39', current: '#40c463',
  },
  dark: {
    bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#9198a1', grid: '#21262d',
    from: '#0e4429', to: '#39d353', current: '#26a641',
  },
}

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

async function fetchCounts() {
  const { user } = await graphql(`{ user(login: "${USER}") { createdAt } }`)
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
    review: reviewData(review, USER),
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

const fmt = (n) => n.toLocaleString('en-US')
const compact = (n) =>
  n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n)

// Four grid steps of a round size (1, 1.5, 2, 3 or 5 × 10^n) that cover `value`.
function niceMax(value) {
  const raw = Math.max(value, 4) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 1.5, 2, 3, 5, 10].map((m) => m * pow).find((s) => s >= raw)
  return step * 4
}

function render({ createdAt, years }, t, updated) {
  const W = 840
  const H = 300
  const left = 56
  const right = 24
  const top = 118
  const bottom = 40
  const chartW = W - left - right
  const chartH = H - top - bottom
  const currentYear = years.at(-1).year

  const total = years.reduce((s, y) => s + y.commits, 0)
  const best = years.reduce((a, b) => (b.commits > a.commits ? b : a))
  const thisYear = years.at(-1)
  const max = niceMax(best.commits)

  const slot = chartW / years.length
  const barW = Math.min(48, slot * 0.62)

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = top + chartH - f * chartH
      return `<line x1="${left}" x2="${W - right}" y1="${y}" y2="${y}" stroke="${t.grid}" stroke-width="1"/>
    <text x="${left - 10}" y="${y + 4}" class="axis" text-anchor="end">${compact(max * f)}</text>`
    })
    .join('\n    ')

  const bars = years
    .map((d, i) => {
      const h = Math.max(d.commits > 0 ? 2 : 0, (d.commits / max) * chartH)
      const x = left + slot * i + (slot - barW) / 2
      const y = top + chartH - h
      const cx = x + barW / 2
      const isCurrent = d.year === currentYear
      const isBest = d.year === best.year
      const fill = isCurrent ? `url(#current)` : 'url(#bar)'
      const label = compact(d.commits)
      return `<g class="bar" style="animation-delay:${(i * 0.06).toFixed(2)}s">
      <title>${d.year}: ${fmt(d.commits)} commits${isCurrent ? ' (so far)' : ''}</title>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${fill}"${isCurrent ? ` stroke="${t.to}" stroke-width="1.5" stroke-dasharray="4 3"` : ''}/>
      <text x="${cx.toFixed(1)}" y="${(y - 8).toFixed(1)}" class="value${isBest ? ' best' : ''}" text-anchor="middle">${label}</text>
    </g>
    <text x="${cx.toFixed(1)}" y="${top + chartH + 22}" class="year${isCurrent ? ' now' : ''}" text-anchor="middle">${d.year}</text>`
    })
    .join('\n    ')

  const stat = (x, value, label) => `<g transform="translate(${x} 38)">
      <text class="stat" text-anchor="end">${value}</text>
      <text y="20" class="label" text-anchor="end">${label}</text>
    </g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">Commits per year</title>
  <desc id="desc">${years.map((d) => `${d.year}: ${d.commits}`).join(', ')}</desc>
  <defs>
    <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="${t.from}"/>
      <stop offset="1" stop-color="${t.to}"/>
    </linearGradient>
    <linearGradient id="current" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="${t.from}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${t.current}" stop-opacity="0.8"/>
    </linearGradient>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.text}; }
    .title { font-size: 20px; font-weight: 600; }
    .sub, .label, .axis { fill: ${t.muted}; }
    .sub { font-size: 13px; }
    .stat { font-size: 22px; font-weight: 700; }
    .label { font-size: 12px; }
    .axis { font-size: 11px; }
    .year { font-size: 12px; fill: ${t.muted}; }
    .year.now { fill: ${t.text}; font-weight: 600; }
    .value { font-size: 12px; font-weight: 600; }
    .value.best { fill: ${t.to}; }
    .bar { transform-box: fill-box; transform-origin: bottom; animation: grow 0.8s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes grow { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .bar { animation: none; } }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
  <text x="24" y="42" class="title">📈 Commits per year</text>
  <text x="24" y="64" class="sub">@${USER} · since ${new Date(createdAt).getUTCFullYear()} · updated ${updated}</text>
  ${stat(W - 24 - 270, fmt(total), 'total commits')}
  ${stat(W - 24 - 135, `${fmt(best.commits)}`, `best year · ${best.year}`)}
  ${stat(W - 24, fmt(thisYear.commits), `${thisYear.year} so far`)}
  <g>
    ${gridLines}
  </g>
  <g>
    ${bars}
  </g>
</svg>
`
}

const data = process.env.COMMITS_JSON
  ? JSON.parse(await readFile(process.env.COMMITS_JSON, 'utf8'))
  : await fetchCounts()

const updated = new Date().toISOString().slice(0, 10)
await mkdir(OUT_DIR, { recursive: true })
for (const [name, theme] of Object.entries(THEMES)) {
  await writeFile(new URL(`commits-${name}.svg`, OUT_DIR), render(data, theme, updated))
}
console.log(data.years.map((d) => `${d.year}: ${d.commits}`).join('\n'))

if (data.days) {
  const h = habits(data.days, updated)
  for (const [name, theme] of Object.entries(THEMES)) {
    await writeFile(new URL(`habits-${name}.svg`, OUT_DIR), renderHabits(h, theme, USER))
  }
  console.log(`streak ${h.current.length}, longest ${h.longest.length}, active ${h.active}, weekdays ${h.weekdays}`)
}

if (data.review) {
  const year = data.years.at(-1).year
  for (const [name, theme] of Object.entries(THEMES)) {
    await writeFile(new URL(`review-${name}.svg`, OUT_DIR), renderReview(data.review, year, theme, USER))
  }
  console.log(data.review.slice(0, 5).map((r) => `${r.name ?? 'private'}: ${r.commits}`).join(', '))
}

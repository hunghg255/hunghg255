// "Year in review": the repositories with the most commits this year and the
// languages of those commits (each repository counts as its main language).
// Private repositories are never named.

const fmt = (n) => n.toLocaleString('en-US')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const REVIEW_QUERY = (user, year, to) => `{ user(login: "${user}") {
  contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${to}") {
    commitContributionsByRepository(maxRepositories: 100) {
      repository { name owner { login } isPrivate primaryLanguage { name color } }
      contributions { totalCount }
    }
  }
} }`

export function reviewData(data, user) {
  return data.user.contributionsCollection.commitContributionsByRepository.map(({ repository: r, contributions }) => ({
    name: r.isPrivate ? null : r.owner.login === user ? r.name : `${r.owner.login}/${r.name}`,
    commits: contributions.totalCount,
    language: r.primaryLanguage?.name ?? 'Other',
    color: r.primaryLanguage?.color ?? '#8b949e',
  }))
}

function languages(repos, limit) {
  const by = new Map()
  for (const r of repos) {
    const l = by.get(r.language) ?? { name: r.language, color: r.color, commits: 0 }
    l.commits += r.commits
    by.set(r.language, l)
  }
  const sorted = [...by.values()].sort((a, b) => b.commits - a.commits)
  if (sorted.length <= limit) return sorted
  const rest = sorted.slice(limit - 1).reduce((s, l) => s + l.commits, 0)
  return [...sorted.slice(0, limit - 1), { name: 'Other', color: '#8b949e', commits: rest }]
}

export function renderReview(repos, year, t, user) {
  const W = 840
  const H = 272
  const top = [...repos].sort((a, b) => b.commits - a.commits).slice(0, 5)
  const langs = languages(repos, 6)
  const total = repos.reduce((s, r) => s + r.commits, 0) || 1
  const max = Math.max(...top.map((r) => r.commits), 1)

  const labelW = 150
  const barX = 24 + labelW
  const barMax = 440 - barX - 44
  const repoRows = top
    .map((r, i) => {
      const y = 114 + i * 28
      const w = Math.max(3, (r.commits / max) * barMax)
      const name = r.name ? esc(r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name) : '🔒 private repo'
      return `<g class="row" style="animation-delay:${(i * 0.08).toFixed(2)}s">
      <title>${r.name ? esc(r.name) : 'Private repository'}: ${fmt(r.commits)} commits</title>
      <text x="24" y="${y + 13}" class="repo${r.name ? '' : ' muted'}">${name}</text>
      <rect class="grow" x="${barX}" y="${y + 2}" width="${w.toFixed(1)}" height="14" rx="4" fill="${r.color}"/>
      <text x="${(barX + w + 8).toFixed(1)}" y="${y + 14}" class="count">${fmt(r.commits)}</text>
    </g>`
    })
    .join('\n    ')

  const stackX = 500
  const stackW = W - 24 - stackX
  let x = stackX
  const segments = langs
    .map((l) => {
      const w = (l.commits / total) * stackW
      const seg = `<rect x="${x.toFixed(1)}" y="114" width="${Math.max(w, 0.5).toFixed(1)}" height="12" fill="${l.color}"><title>${esc(l.name)}: ${fmt(l.commits)} commits</title></rect>`
      x += w
      return seg
    })
    .join('\n      ')
  const legend = langs
    .map((l, i) => {
      const lx = stackX + (i % 2) * (stackW / 2)
      const ly = 156 + Math.floor(i / 2) * 28
      const pct = (l.commits / total) * 100
      return `<g transform="translate(${lx.toFixed(1)} ${ly})">
      <circle cx="6" cy="-4" r="5" fill="${l.color}"/>
      <text x="18" class="lang">${esc(l.name)}</text>
      <text x="${(stackW / 2 - 16).toFixed(1)}" class="pct" text-anchor="end">${pct < 1 ? '<1' : pct.toFixed(pct < 10 ? 1 : 0)}%</text>
    </g>`
    })
    .join('\n    ')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="rtitle rdesc">
  <title id="rtitle">${year} in review</title>
  <desc id="rdesc">Top repositories: ${top.map((r) => `${r.name ?? 'private'} ${r.commits}`).join(', ')}. Languages: ${langs.map((l) => `${l.name} ${Math.round((l.commits / total) * 100)}%`).join(', ')}.</desc>
  <defs>
    <clipPath id="stack"><rect x="${stackX}" y="114" width="${stackW}" height="12" rx="6"/></clipPath>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.text}; }
    .title { font-size: 20px; font-weight: 600; }
    .head, .label, .count, .pct, .muted { fill: ${t.muted}; }
    .head { font-size: 13px; }
    .label { font-size: 13px; font-weight: 600; }
    .repo { font-size: 13px; font-weight: 600; }
    .count, .pct { font-size: 12px; }
    .lang { font-size: 13px; }
    .grow { transform-box: fill-box; transform-origin: left; animation: grow 0.8s cubic-bezier(.2,.8,.2,1) both; animation-delay: inherit; }
    .row { animation: fade 0.6s ease both; }
    @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .grow, .row { animation: none; } }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
  <text x="24" y="42" class="title">🗓️ ${year} in review</text>
  <text x="24" y="64" class="head">@${user} · ${fmt(total)} commits across ${repos.length} repositories</text>
  <text x="24" y="100" class="label">🏗️ Top repositories</text>
  ${repoRows}
  <line x1="470" x2="470" y1="108" y2="${H - 28}" stroke="${t.grid}"/>
  <text x="${stackX}" y="100" class="label">🧬 Languages by commits</text>
  <g clip-path="url(#stack)">
      ${segments}
  </g>
  ${legend}
</svg>
`
}

// One SVG card with everything: headline numbers, commits per year, the busiest
// weekday, this year's top repositories and its languages.

import { WEEKDAYS } from './habits.mjs'
import { languages } from './review.mjs'

const W = 840
const H = 486
const SPLIT = 556 // x of the vertical divider between the left and right columns

const fmt = (n) => n.toLocaleString('en-US')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const compact = (n) =>
  n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n)
const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`

// Four grid steps of a round size (1, 1.5, 2, 3 or 5 × 10^n) that cover `value`.
function niceMax(value) {
  const raw = Math.max(value, 4) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  return [1, 1.5, 2, 3, 5, 10].map((m) => m * pow).find((s) => s >= raw) * 4
}

const grow = (i, axis) => `class="grow-${axis}" style="animation-delay:${(i * 0.06).toFixed(2)}s"`

function kpis(items) {
  return items
    .map(([value, label], i) => {
      const x = W - 24 - (items.length - 1 - i) * 118
      return `<text x="${x}" y="44" class="kpi" text-anchor="end">${value}</text>
  <text x="${x}" y="64" class="kpi-label" text-anchor="end">${label}</text>`
    })
    .join('\n  ')
}

function yearChart(years, t) {
  const left = 52
  const right = SPLIT - 28
  const top = 132
  const height = 116
  const max = niceMax(Math.max(...years.map((y) => y.commits)))
  const slot = (right - left) / years.length
  const barW = Math.min(36, slot * 0.6)
  const current = years.at(-1).year
  const best = years.reduce((a, b) => (b.commits > a.commits ? b : a)).year

  const grid = [0, 0.5, 1]
    .map((f) => {
      const y = top + height - f * height
      return `<line x1="${left}" x2="${right}" y1="${y}" y2="${y}" stroke="${t.grid}"/>
    <text x="${left - 8}" y="${y + 4}" class="axis" text-anchor="end">${compact(max * f)}</text>`
    })
    .join('\n    ')
  const bars = years
    .map((d, i) => {
      const h = Math.max(d.commits > 0 ? 2 : 0, (d.commits / max) * height)
      const x = left + slot * i + (slot - barW) / 2
      const cx = (x + barW / 2).toFixed(1)
      const y = top + height - h
      const now = d.year === current
      return `<g ${grow(i, 'y')}>
      <title>${d.year}: ${fmt(d.commits)} commits${now ? ' so far' : ''}</title>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="url(#${now ? 'now' : 'bar'})"${now ? ` stroke="${t.to}" stroke-dasharray="3 2"` : ''}/>
      <text x="${cx}" y="${(y - 6).toFixed(1)}" class="value${d.year === best ? ' accent' : ''}" text-anchor="middle">${compact(d.commits)}</text>
    </g>
    <text x="${cx}" y="${top + height + 18}" class="tick${now ? ' strong' : ''}" text-anchor="middle">${years.length > 10 ? `'${String(d.year).slice(2)}` : d.year}</text>`
    })
    .join('\n    ')
  return `<text x="24" y="104" class="section">COMMITS PER YEAR</text>
  ${grid}
  ${bars}`
}

function weekdayChart(h, t) {
  const left = SPLIT + 24
  const width = W - 24 - left
  const top = 128
  const height = 88
  const max = Math.max(...h.weekdays, 1)
  const busiest = h.weekdays.indexOf(max)
  const slot = width / 7
  const barW = slot * 0.56
  const bars = h.weekdays
    .map((n, i) => {
      const bh = Math.max(n > 0 ? 2 : 0, (n / max) * height)
      const x = left + slot * i + (slot - barW) / 2
      const best = i === busiest
      return `<g ${grow(i, 'y')}>
      <title>${WEEKDAYS[i]}: ${fmt(n)} contributions</title>
      <rect x="${x.toFixed(1)}" y="${(top + height - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${best ? t.to : 'url(#bar)'}"/>
    </g>
    <text x="${(x + barW / 2).toFixed(1)}" y="${top + height + 18}" class="tick${best ? ' strong' : ''}" text-anchor="middle">${WEEKDAYS[i].slice(0, 2)}</text>`
    })
    .join('\n    ')
  return `<text x="${left}" y="104" class="section">BUSIEST DAY · <tspan class="accent">${WEEKDAYS[busiest].toUpperCase()}</tspan></text>
  ${bars}
  <text x="${left}" y="266" class="note">📅 ${plural(h.active, 'active day')} · ${fmt(h.activeThisYear)} in ${h.year}</text>`
}

function repoRows(repos, t) {
  const top = repos.slice(0, 5)
  const max = Math.max(...top.map((r) => r.commits), 1)
  const barX = 168
  const barMax = SPLIT - 28 - barX - 44
  return top
    .map((r, i) => {
      const y = 344 + i * 26
      const w = Math.max(3, (r.commits / max) * barMax)
      const name = r.name ? esc(r.name.length > 19 ? `${r.name.slice(0, 18)}…` : r.name) : '🔒 private'
      return `<text x="24" y="${y + 11}" class="repo${r.name ? '' : ' muted'}">${name}<title>${r.name ? esc(r.name) : 'Private repository'}</title></text>
  <rect ${grow(i, 'x')} x="${barX}" y="${y}" width="${w.toFixed(1)}" height="12" rx="3" fill="${r.color}"/>
  <text x="${(barX + w + 8).toFixed(1)}" y="${y + 11}" class="axis">${fmt(r.commits)}</text>`
    })
    .join('\n  ')
}

function languageBlock(repos, total) {
  const left = SPLIT + 24
  const width = W - 24 - left
  const langs = languages(repos, 6)
  let x = left
  const segments = langs
    .map((l) => {
      const w = (l.commits / total) * width
      const seg = `<rect x="${x.toFixed(1)}" y="342" width="${Math.max(w, 0.5).toFixed(1)}" height="10" fill="${l.color}"><title>${esc(l.name)}: ${fmt(l.commits)} commits</title></rect>`
      x += w
      return seg
    })
    .join('\n    ')
  const legend = langs
    .map((l, i) => {
      const lx = left + (i % 2) * (width / 2)
      const ly = 382 + Math.floor(i / 2) * 26
      const pct = (l.commits / total) * 100
      return `<circle cx="${(lx + 5).toFixed(1)}" cy="${ly - 4}" r="4.5" fill="${l.color}"/>
  <text x="${(lx + 16).toFixed(1)}" y="${ly}" class="lang">${esc(l.name)} <tspan class="axis" dx="2">${pct < 1 ? '&lt;1' : pct.toFixed(pct < 10 ? 1 : 0)}%</tspan></text>`
    })
    .join('\n  ')
  return `<clipPath id="stack"><rect x="${left}" y="342" width="${width}" height="10" rx="5"/></clipPath>
  <g clip-path="url(#stack)">
    ${segments}
  </g>
  ${legend}`
}

export function renderCard({ createdAt, years, review }, h, t, { user, updated }) {
  const year = years.at(-1).year
  const total = years.reduce((s, y) => s + y.commits, 0)
  const repos = [...(review ?? [])].sort((a, b) => b.commits - a.commits)
  const yearCommits = repos.reduce((s, r) => s + r.commits, 0) || 1

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">GitHub stats for @${user}</title>
  <desc id="desc">${fmt(total)} commits since ${new Date(createdAt).getUTCFullYear()}; ${years.map((d) => `${d.year}: ${d.commits}`).join(', ')}. Current streak ${h.current.length} days, longest ${h.longest.length} days.</desc>
  <defs>
    <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient>
    <linearGradient id="now" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.from}" stop-opacity="0.5"/><stop offset="1" stop-color="${t.current}" stop-opacity="0.85"/></linearGradient>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.text}; }
    .title { font-size: 20px; font-weight: 600; }
    .sub, .kpi-label, .axis, .tick, .note, .muted { fill: ${t.muted}; }
    .sub { font-size: 13px; }
    .kpi { font-size: 22px; font-weight: 700; }
    .kpi-label { font-size: 12px; }
    .section { font-size: 11px; font-weight: 700; letter-spacing: .08em; fill: ${t.muted}; }
    .axis, .tick, .note { font-size: 11px; }
    .note { font-size: 12px; }
    .value { font-size: 11px; font-weight: 600; }
    .accent { fill: ${t.to}; }
    .strong { fill: ${t.text}; font-weight: 700; }
    .repo, .lang { font-size: 12px; }
    .repo { font-weight: 600; }
    .grow-y, .grow-x { transform-box: fill-box; animation: 0.8s cubic-bezier(.2,.8,.2,1) both; }
    .grow-y { transform-origin: bottom; animation-name: gy; }
    .grow-x { transform-origin: left; animation-name: gx; }
    @keyframes gy { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
    @keyframes gx { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @media (prefers-reduced-motion: reduce) { .grow-y, .grow-x { animation: none; } }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
  <text x="24" y="42" class="title">📊 GitHub stats</text>
  <text x="24" y="64" class="sub">@${user} · since ${new Date(createdAt).getUTCFullYear()} · updated ${updated}</text>
  ${kpis([
    [fmt(total), 'total commits'],
    [fmt(years.at(-1).commits), `commits in ${year}`],
    [`🔥 ${fmt(h.current.length)}`, 'day streak'],
    [`🏆 ${fmt(h.longest.length)}`, 'longest streak'],
  ])}
  <line x1="24" x2="${W - 24}" y1="82" y2="82" stroke="${t.grid}"/>
  ${yearChart(years, t)}
  <line x1="${SPLIT}" x2="${SPLIT}" y1="96" y2="270" stroke="${t.grid}"/>
  ${weekdayChart(h, t)}
  <line x1="24" x2="${W - 24}" y1="292" y2="292" stroke="${t.grid}"/>
  <text x="24" y="320" class="section">TOP REPOSITORIES · ${year}</text>
  <text x="${SPLIT + 24}" y="320" class="section">LANGUAGES · ${year}</text>
  ${repos.length ? repoRows(repos, t) : `<text x="24" y="356" class="note">No commits yet this year</text>`}
  <line x1="${SPLIT}" x2="${SPLIT}" y1="306" y2="${H - 24}" stroke="${t.grid}"/>
  ${repos.length ? languageBlock(repos, yearCommits) : ''}
</svg>
`
}

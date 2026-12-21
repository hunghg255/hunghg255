// One "bento" SVG card: colored tiles with the headline numbers, commits per
// year, this year's top repositories and its languages.

import { WEEKDAYS } from './habits.mjs'
import { languages } from './review.mjs'

const W = 1200
const H = 690
const PAD = 40
const GAP = 16

// Tile colors stay the same in both themes; only the page around them changes.
const TILE = { lime: '#d7ff3c', pink: '#ff5cb6', lilac: '#c6b5ff', orange: '#ff7b2e', blue: '#3c3cff' }
const INK = '#0e0e11'
const PALETTE = [TILE.lime, TILE.pink, TILE.lilac, TILE.orange, TILE.blue, '#8a8a93']
const PAGE = {
  dark: { bg: '#0e0e11', text: '#f5f5f2', muted: '#8f8f99', tile: '#1b1b20', faint: '#3a3a43' },
  light: { bg: '#f4f4ef', text: '#0e0e11', muted: '#6b6b73', tile: '#ffffff', faint: '#dcdcd4' },
}

const fmt = (n) => n.toLocaleString('en-US')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const compact = (n) =>
  n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n)

// Largest font size (up to `max`) at which `text` fits in `width`, for the heavy display face.
const fit = (text, width, max) => Math.min(max, Math.floor(width / (text.length * 0.64)))

function tile(x, y, w, h, fill, body, delay = 0) {
  return `<g transform="translate(${x} ${y})">
    <g class="pop" style="animation-delay:${delay}s">
    <rect width="${w}" height="${h}" rx="22" fill="${fill}"/>
    ${body}
    </g>
  </g>`
}

const label = (text, fill) => `<text x="26" y="40" class="label" fill="${fill}">${text}</text>`

function big(text, width, max, y, fill) {
  return `<text x="24" y="${y}" class="big" font-size="${fit(text, width, max)}" fill="${fill}">${text}</text>`
}

function weekBars(weekdays, x, y, w, h) {
  const max = Math.max(...weekdays, 1)
  const best = weekdays.indexOf(max)
  const slot = w / 7
  return weekdays
    .map((n, i) => {
      const bh = Math.max(3, (n / max) * h)
      return `<rect class="gy" style="animation-delay:${(0.3 + i * 0.05).toFixed(2)}s" x="${(x + i * slot + slot * 0.18).toFixed(1)}" y="${(y + h - bh).toFixed(1)}" width="${(slot * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${INK}" fill-opacity="${i === best ? 1 : 0.28}"><title>${WEEKDAYS[i]}: ${fmt(n)}</title></rect>`
    })
    .join('\n    ')
}

function yearTile(years, p, x, y, w, h) {
  const max = Math.max(...years.map((d) => d.commits), 1)
  const left = 26
  const top = 74
  const chartH = h - top - 40
  const slot = (w - left * 2) / years.length
  const barW = Math.min(30, slot * 0.62)
  const best = years.reduce((a, b) => (b.commits > a.commits ? b : a)).year
  const bars = years
    .map((d, i) => {
      const bh = Math.max(3, (d.commits / max) * chartH)
      const bx = left + i * slot + (slot - barW) / 2
      const cx = (bx + barW / 2).toFixed(1)
      const now = i === years.length - 1
      const fill = now ? TILE.pink : d.year === best ? TILE.lime : d.commits / max > 0.25 ? TILE.lilac : p.faint
      return `<rect class="gy" style="animation-delay:${(0.2 + i * 0.05).toFixed(2)}s" x="${bx.toFixed(1)}" y="${(top + chartH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${fill}"><title>${d.year}: ${fmt(d.commits)} commits</title></rect>
    <text x="${cx}" y="${(top + chartH - bh - 7).toFixed(1)}" class="mono small" fill="${p.muted}" text-anchor="middle">${compact(d.commits)}</text>
    <text x="${cx}" y="${h - 16}" class="mono small" fill="${now ? p.text : p.muted}" text-anchor="middle">'${String(d.year).slice(2)}</text>`
    })
    .join('\n    ')
  return tile(x, y, w, h, p.tile, `${label('COMMITS PER YEAR', p.muted)}
    ${bars}`, 0.24)
}

function repoTile(repos, p, x, y, w, h, year) {
  const top = repos.slice(0, 5)
  const max = Math.max(...top.map((r) => r.commits), 1)
  const rows = top
    .map((r, i) => {
      const ry = 66 + i * 26
      const name = r.name ? esc(r.name.length > 17 ? `${r.name.slice(0, 16)}…` : r.name) : '🔒 private'
      const bw = Math.max(4, (r.commits / max) * (w - 26 - 156 - 40))
      return `<text x="26" y="${ry + 11}" class="repo" fill="${r.name ? p.text : p.muted}">${name}</text>
    <rect class="gx" style="animation-delay:${(0.3 + i * 0.06).toFixed(2)}s" x="156" y="${ry}" width="${bw.toFixed(1)}" height="12" rx="6" fill="${PALETTE[i]}"><title>${r.name ? esc(r.name) : 'Private repository'}: ${fmt(r.commits)} commits</title></rect>
    <text x="${(156 + bw + 8).toFixed(1)}" y="${ry + 11}" class="mono small" fill="${p.muted}">${compact(r.commits)}</text>`
    })
    .join('\n    ')
  return tile(x, y, w, h, p.tile, `${label(`TOP REPOS · ${year}`, p.muted)}
    ${rows || `<text x="26" y="84" class="repo" fill="${p.muted}">No commits yet</text>`}`, 0.28)
}

function languageTile(repos, p, x, y, w, h, year) {
  const total = repos.reduce((s, r) => s + r.commits, 0)
  if (!total) return tile(x, y, w, h, p.tile, label(`LANGUAGES · ${year}`, p.muted), 0.32)
  const langs = languages(repos, 6)
  const barW = w - 52
  let bx = 26
  const segments = langs
    .map((l, i) => {
      const sw = (l.commits / total) * barW
      const seg = `<rect x="${bx.toFixed(1)}" y="64" width="${Math.max(sw, 0.5).toFixed(1)}" height="22" fill="${PALETTE[i]}"><title>${esc(l.name)}: ${fmt(l.commits)} commits</title></rect>`
      bx += sw
      return seg
    })
    .join('\n      ')
  const legend = langs
    .map((l, i) => {
      const lx = 26 + (i % 2) * (barW / 2)
      const ly = 120 + Math.floor(i / 2) * 26
      const pct = (l.commits / total) * 100
      return `<rect x="${lx}" y="${ly - 10}" width="11" height="11" rx="3" fill="${PALETTE[i]}"/>
    <text x="${lx + 19}" y="${ly}" class="mono legend" fill="${p.text}">${esc(l.name)} <tspan fill="${p.muted}">${pct < 1 ? '&lt;1' : Math.round(pct)}%</tspan></text>`
    })
    .join('\n    ')
  return tile(x, y, w, h, p.tile, `${label(`LANGUAGES · ${year}`, p.muted)}
    <text x="${w - 26}" y="41" class="headline" fill="${p.text}" text-anchor="end">${esc(langs[0].name)}</text>
    <clipPath id="stack"><rect x="26" y="64" width="${barW}" height="22" rx="11"/></clipPath>
    <g clip-path="url(#stack)">
      ${segments}
    </g>
    ${legend}`, 0.32)
}

export function renderCard({ createdAt, years, review }, h, theme, { user, updated }) {
  const p = PAGE[theme]
  const year = years.at(-1).year
  const since = new Date(createdAt).getUTCFullYear()
  const total = years.reduce((s, d) => s + d.commits, 0)
  const best = years.reduce((a, b) => (b.commits > a.commits ? b : a))
  const busiest = h.weekdays.indexOf(Math.max(...h.weekdays))
  const repos = [...(review ?? [])].sort((a, b) => b.commits - a.commits)

  const right = 452 // x where the tile grid starts
  const gridW = W - PAD - right
  const r1 = 214
  const r2 = 150
  const r3 = H - PAD * 2 - r1 - r2 - GAP * 2
  const y2 = PAD + r1 + GAP
  const y3 = y2 + r2 + GAP
  const wCommits = 412
  const wStreak = gridW - wCommits - GAP
  const w3 = (gridW - GAP * 2) / 3
  const wHalf = (gridW - GAP) / 2

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">GitHub stats for @${user}</title>
  <desc id="desc">${fmt(total)} commits since ${since}, ${fmt(years.at(-1).commits)} in ${year}. Streak ${h.current.length} days. Busiest day ${WEEKDAYS[busiest]}. ${fmt(h.active)} active days.</desc>
  <style>
    text { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .big, .title, .headline { font-weight: 900; letter-spacing: -0.045em; }
    .title { font-size: 92px; }
    .headline { font-size: 22px; letter-spacing: -0.02em; }
    .mid { font-size: 17px; font-weight: 700; }
    .label, .mono { font-family: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Consolas, monospace; }
    .label { font-size: 14px; font-weight: 600; letter-spacing: 0.12em; }
    .small { font-size: 11px; }
    .legend { font-size: 13px; }
    .handle { font-size: 22px; font-weight: 600; }
    .repo { font-size: 14px; font-weight: 600; }
    .gy, .gx { transform-box: fill-box; animation: 0.8s cubic-bezier(.2,.8,.2,1) both; }
    .gy { transform-origin: bottom; animation-name: gy; }
    .gx { transform-origin: left; animation-name: gx; }
    .pop { animation: pop 0.6s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes gy { from { transform: scaleY(0); } to { transform: scaleY(1); } }
    @keyframes gx { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes pop { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .gy, .gx, .pop { animation: none; } }
  </style>
  <rect width="${W}" height="${H}" rx="28" fill="${p.bg}"/>

  <g class="pop">
    <rect x="${PAD}" y="${PAD}" width="132" height="40" rx="20" fill="${TILE.lime}"/>
    <text x="${PAD + 66}" y="${PAD + 26}" class="label" fill="${INK}" text-anchor="middle">${years.length} YEARS</text>
    <text x="${PAD - 4}" y="${PAD + 150}" class="title" fill="${p.text}">GitHub</text>
    <text x="${PAD - 4}" y="${PAD + 240}" class="title" fill="${p.text}">stats<tspan fill="${TILE.pink}">.</tspan></text>
    <text x="${PAD}" y="${PAD + 290}" class="mono handle" fill="${p.text}">@${user}</text>
    <text x="${PAD}" y="${PAD + 318}" class="mono legend" fill="${p.muted}">since ${since} · updated ${updated}</text>
  </g>

  ${tile(right, PAD, wCommits, r1, TILE.lime, `${label('TOTAL COMMITS', INK)}
    ${big(fmt(total), wCommits - 48, 112, 140, INK)}
    <text x="26" y="${r1 - 26}" class="mid" fill="${INK}">${fmt(years.at(-1).commits)} in ${year}</text>`, 0.04)}
  ${tile(right + wCommits + GAP, PAD, wStreak, r1, TILE.pink, `${label('STREAK', INK)}
    ${big(fmt(h.current.length), wStreak - 48, 100, 140, INK)}
    <text x="26" y="${r1 - 26}" class="mid" fill="${INK}">days in a row${h.longest.length > h.current.length ? ` · best ${fmt(h.longest.length)}` : ''}</text>`, 0.08)}

  ${tile(right, y2, w3, r2, TILE.lilac, `${label('ACTIVE DAYS', INK)}
    ${big(fmt(h.active), w3 - 48, 60, 100, INK)}
    <text x="26" y="${r2 - 22}" class="mid" fill="${INK}">${fmt(h.activeThisYear)} in ${year}</text>`, 0.12)}
  ${tile(right + w3 + GAP, y2, w3, r2, TILE.orange, `${label('BEST DAY', INK)}
    ${big(WEEKDAYS[busiest], 110, 60, 100, INK)}
    ${weekBars(h.weekdays, 26, r2 - 40, w3 - 52, 22)}`, 0.16)}
  ${tile(right + (w3 + GAP) * 2, y2, w3, r2, TILE.blue, `${label('BEST YEAR', '#ffffff')}
    ${big(String(best.year), w3 - 48, 60, 100, '#ffffff')}
    <text x="26" y="${r2 - 22}" class="mid" fill="#ffffff">${fmt(best.commits)} commits</text>`, 0.2)}

  ${yearTile(years, p, PAD, y3, right - PAD - GAP, r3)}
  ${repoTile(repos, p, right, y3, wHalf, r3, year)}
  ${languageTile(repos, p, right + wHalf + GAP, y3, wHalf, r3, year)}
</svg>
`
}

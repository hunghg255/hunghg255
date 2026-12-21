// One "bento" SVG card: avatar and name, colored tiles with the headline
// numbers, commits per year, this year's top repositories and its languages,
// and a strip with this year's AI-assisted commits.

import { WEEKDAYS } from './habits.mjs'
import { languages } from './review.mjs'
import { aiTile } from './ai-tile.mjs'

const W = 1200
const PAD = 20
const GAP = 16

// Tile colors stay the same in both themes; only the page around them changes.
// Tile colors in order: commits, streak, active days, best day, a fifth for charts.
export const PALETTES = {
  citrus: ['#d7ff3c', '#5eead4', '#a5b4fc', '#ffb340', '#60a5fa'],
  ocean: ['#7dd3fc', '#2dd4bf', '#c4b5fd', '#fcd34d', '#818cf8'],
  forest: ['#a3e635', '#34d399', '#fde68a', '#fb923c', '#22d3ee'],
}
let T = PALETTES.citrus
const INK = '#0e0e11'
let PALETTE = [...T, '#8a8a93']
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
      const fill = now ? T[1] : d.year === best ? T[0] : d.commits / max > 0.25 ? T[2] : p.faint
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
      const ry = 72 + i * 32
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
      const seg = `<rect x="${bx.toFixed(1)}" y="70" width="${Math.max(sw, 0.5).toFixed(1)}" height="22" fill="${PALETTE[i]}"><title>${esc(l.name)}: ${fmt(l.commits)} commits</title></rect>`
      bx += sw
      return seg
    })
    .join('\n      ')
  const legend = langs
    .map((l, i) => {
      const lx = 26 + (i % 2) * (barW / 2)
      const ly = 132 + Math.floor(i / 2) * 32
      const pct = (l.commits / total) * 100
      return `<rect x="${lx}" y="${ly - 10}" width="11" height="11" rx="3" fill="${PALETTE[i]}"/>
    <text x="${lx + 19}" y="${ly}" class="mono legend" fill="${p.text}">${esc(l.name)} <tspan fill="${p.muted}">${pct < 1 ? '&lt;1' : Math.round(pct)}%</tspan></text>`
    })
    .join('\n    ')
  return tile(x, y, w, h, p.tile, `${label(`LANGUAGES · ${year}`, p.muted)}
    <clipPath id="stack"><rect x="26" y="70" width="${barW}" height="22" rx="11"/></clipPath>
    <g clip-path="url(#stack)">
      ${segments}
    </g>
    ${legend}`, 0.32)
}

function aiStrip(ai, p, style, x, y, w, h) {
  const c =
    style === 'dark'
      ? { text: p.text, muted: p.muted, accent: p === PAGE.dark ? T[0] : p.text, bg: p.tile, colors: [T[0], T[1], T[2], T[3], T[4]] }
      : { text: INK, muted: INK, accent: INK, bg: T[4], colors: [T[0], '#ffffff', T[1], T[3], T[2]] }
  return tile(x, y, w, h, style === 'dark' ? p.tile : T[4], aiTile(ai, w, h, c, label, big), 0.36)
}

export function renderCard({ createdAt, name, avatar, years, review, ai }, h, theme, { user, updated, palette = 'citrus', aiStyle = 'dark' }) {
  T = PALETTES[palette]
  PALETTE = [...T, '#8a8a93']
  const p = PAGE[theme]
  const year = years.at(-1).year
  const since = new Date(createdAt).getUTCFullYear()
  const total = years.reduce((s, d) => s + d.commits, 0)
  const best = years.reduce((a, b) => (b.commits > a.commits ? b : a))
  const busiest = h.weekdays.indexOf(Math.max(...h.weekdays))
  const repos = [...(review ?? [])].sort((a, b) => b.commits - a.commits)

  const gridW = W - PAD * 2
  const y1 = PAD + 72 + 20
  const r1 = 190
  const y2 = y1 + r1 + GAP
  const r2 = 250
  const y3 = y2 + r2 + GAP
  const r3 = 140
  const showAi = ai && ai.total > 0
  const H = (showAi ? y3 + r3 : y2 + r2) + PAD
  // Row 1: commits, streak, active days, best day. Row 2: years, repos, languages.
  const w1 = [388, 280, 244]
  w1.push(gridW - w1.reduce((a, b) => a + b, 0) - GAP * 3)
  const x1 = w1.map((_, i) => PAD + w1.slice(0, i).reduce((a, b) => a + b, 0) + GAP * i)
  const wSide = 330
  const wYears = gridW - wSide * 2 - GAP * 2
  const xRepos = PAD + wYears + GAP
  const xLangs = xRepos + wSide + GAP

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">GitHub stats for @${user}</title>
  <desc id="desc">${fmt(total)} commits since ${since}, ${fmt(years.at(-1).commits)} in ${year}. Streak ${h.current.length} days. Busiest day ${WEEKDAYS[busiest]}. ${fmt(h.active)} active days.</desc>
  <defs>
    <clipPath id="avatar"><circle cx="${PAD + 36}" cy="${PAD + 36}" r="36"/></clipPath>
  </defs>
  <style>
    text { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .big, .name { font-weight: 900; letter-spacing: -0.045em; }
    .name { font-size: 34px; letter-spacing: -0.03em; }
    .mid { font-size: 17px; font-weight: 700; }
    .label, .mono { font-family: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Consolas, monospace; }
    .label { font-size: 14px; font-weight: 600; letter-spacing: 0.12em; }
    .small { font-size: 11px; }
    .legend { font-size: 13px; }
    .handle { font-size: 15px; }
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
  <rect width="${W}" height="${H}" rx="24" fill="${p.bg}"/>

  <g class="pop">
    <circle cx="${PAD + 36}" cy="${PAD + 36}" r="37" fill="${p.faint}"/>
    ${avatar ? `<image href="${avatar}" x="${PAD}" y="${PAD}" width="72" height="72" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatar)"/>` : ''}
    <text x="${PAD + 92}" y="${PAD + 36}" class="name" fill="${p.text}">${esc(name || user)}</text>
    <text x="${PAD + 92}" y="${PAD + 62}" class="mono handle" fill="${p.muted}">@${user} · since ${since} · ${years.length} years on GitHub</text>
    <text x="${W - PAD}" y="${PAD + 62}" class="mono handle" fill="${p.muted}" text-anchor="end">updated ${updated}</text>
  </g>

  ${tile(x1[0], y1, w1[0], r1, T[0], `${label('TOTAL COMMITS', INK)}
    ${big(fmt(total), w1[0] - 48, 108, 132, INK)}
    <text x="26" y="${r1 - 24}" class="mid" fill="${INK}">${fmt(years.at(-1).commits)} in ${year} · best ${best.year}</text>`, 0.04)}
  ${tile(x1[1], y1, w1[1], r1, T[1], `${label('STREAK', INK)}
    ${big(fmt(h.current.length), w1[1] - 48, 96, 132, INK)}
    <text x="26" y="${r1 - 24}" class="mid" fill="${INK}">days in a row${h.longest.length > h.current.length ? ` · best ${fmt(h.longest.length)}` : ''}</text>`, 0.08)}
  ${tile(x1[2], y1, w1[2], r1, T[2], `${label('ACTIVE DAYS', INK)}
    ${big(fmt(h.active), w1[2] - 48, 80, 128, INK)}
    <text x="26" y="${r1 - 24}" class="mid" fill="${INK}">${fmt(h.activeThisYear)} in ${year}</text>`, 0.12)}
  ${tile(x1[3], y1, w1[3], r1, T[3], `${label('BEST DAY', INK)}
    ${big(WEEKDAYS[busiest], w1[3] - 48, 64, 120, INK)}
    ${weekBars(h.weekdays, 26, r1 - 52, w1[3] - 52, 28)}`, 0.16)}

  ${yearTile(years, p, PAD, y2, wYears, r2)}
  ${repoTile(repos, p, xRepos, y2, wSide, r2, year)}
  ${languageTile(repos, p, xLangs, y2, wSide, r2, year)}
  ${showAi ? aiStrip(ai, p, aiStyle, PAD, y3, gridW, r3) : ''}
</svg>
`
}

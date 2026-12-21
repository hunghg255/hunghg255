// Streaks and the busiest day of the week, from the contribution calendar,
// drawn as a second SVG card next to the commits-per-year chart.

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fmt = (n) => n.toLocaleString('en-US')
const DAY = 86400000

function shortDate(iso, withYear) {
  const d = new Date(`${iso}T00:00:00Z`)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${withYear ? `, ${d.getUTCFullYear()}` : ''}`
}

function range(start, end) {
  if (!start) return 'no streak yet'
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  return start === end ? shortDate(start, true) : `${shortDate(start, !sameYear)} – ${shortDate(end, true)}`
}

/** days: [{ date: 'YYYY-MM-DD', count }], today: 'YYYY-MM-DD'. */
export function habits(days, today) {
  const counts = new Map()
  for (const d of days) if (d.date <= today) counts.set(d.date, d.count)
  const dates = [...counts.keys()].sort()

  let longest = { length: 0, start: null, end: null }
  let run = { length: 0, start: null }
  let prev = null
  for (const date of dates) {
    if (counts.get(date) > 0) {
      const next = prev && Date.parse(date) - Date.parse(prev) === DAY && run.length > 0
      run = next ? { length: run.length + 1, start: run.start } : { length: 1, start: date }
      if (run.length > longest.length) longest = { length: run.length, start: run.start, end: date }
    } else {
      run = { length: 0, start: null }
    }
    prev = date
  }

  // Today still counts as part of the streak while it has no contributions yet.
  const iso = (t) => new Date(t).toISOString().slice(0, 10)
  let cursor = Date.parse(today)
  if (!(counts.get(today) > 0)) cursor -= DAY
  let current = { length: 0, start: null, end: null }
  while (counts.get(iso(cursor)) > 0) {
    current = { length: current.length + 1, start: iso(cursor), end: current.end ?? iso(cursor) }
    cursor -= DAY
  }

  const weekdays = WEEKDAYS.map(() => 0)
  let active = 0
  let activeThisYear = 0
  for (const date of dates) {
    const n = counts.get(date)
    weekdays[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7] += n
    if (n > 0) {
      active++
      if (date.slice(0, 4) === today.slice(0, 4)) activeThisYear++
    }
  }
  return { longest, current, weekdays, active, activeThisYear, year: today.slice(0, 4) }
}

export function renderHabits(h, t, user) {
  const W = 840
  const H = 230
  const busiest = h.weekdays.indexOf(Math.max(...h.weekdays))
  const max = Math.max(...h.weekdays, 1)

  const stat = (x, icon, value, unit, label, sub) => `<g transform="translate(${x} 104)">
      <text class="label">${icon} ${label}</text>
      <text y="38"><tspan class="stat">${value}</tspan><tspan class="unit" dx="6">${unit}</tspan></text>
      <text y="62" class="sub">${sub}</text>
    </g>`

  const chartX = 556
  const chartW = W - 24 - chartX
  const top = 92
  const chartH = 92
  const slot = chartW / 7
  const barW = slot * 0.56
  const bars = h.weekdays
    .map((n, i) => {
      const bh = Math.max(n > 0 ? 3 : 0, (n / max) * chartH)
      const x = chartX + slot * i + (slot - barW) / 2
      const y = top + chartH - bh
      const best = i === busiest
      return `<g class="bar" style="animation-delay:${(i * 0.06).toFixed(2)}s">
      <title>${WEEKDAYS[i]}: ${fmt(n)} contributions</title>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${best ? t.to : 'url(#day)'}"/>
    </g>
    <text x="${(x + barW / 2).toFixed(1)}" y="${top + chartH + 20}" class="day${best ? ' best' : ''}" text-anchor="middle">${WEEKDAYS[i]}</text>`
    })
    .join('\n    ')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="htitle hdesc">
  <title id="htitle">Coding habits</title>
  <desc id="hdesc">Current streak ${h.current.length} days, longest streak ${h.longest.length} days, ${h.active} active days, busiest day ${WEEKDAYS[busiest]}.</desc>
  <defs>
    <linearGradient id="day" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="${t.from}"/>
      <stop offset="1" stop-color="${t.current}"/>
    </linearGradient>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.text}; }
    .title { font-size: 20px; font-weight: 600; }
    .head, .label, .sub, .unit, .day { fill: ${t.muted}; }
    .head { font-size: 13px; }
    .label { font-size: 13px; font-weight: 600; }
    .stat { font-size: 30px; font-weight: 700; fill: ${t.text}; }
    .unit { font-size: 14px; }
    .sub { font-size: 12px; }
    .day { font-size: 12px; }
    .day.best { fill: ${t.text}; font-weight: 700; }
    .bar { transform-box: fill-box; transform-origin: bottom; animation: grow 0.8s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes grow { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .bar { animation: none; } }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
  <text x="24" y="42" class="title">🔥 Coding habits</text>
  <text x="24" y="64" class="head">@${user} · days with contributions</text>
  ${stat(24, '⚡', fmt(h.current.length), h.current.length === 1 ? 'day' : 'days', 'Current streak', range(h.current.start, h.current.end))}
  ${stat(200, '🏆', fmt(h.longest.length), h.longest.length === 1 ? 'day' : 'days', 'Longest streak', range(h.longest.start, h.longest.end))}
  ${stat(376, '📅', fmt(h.active), 'days', 'Active days', `${fmt(h.activeThisYear)} in ${h.year}`)}
  <line x1="${chartX - 24}" x2="${chartX - 24}" y1="96" y2="${H - 28}" stroke="${t.grid}"/>
  <text x="${chartX}" y="72" class="label">Busiest day · <tspan fill="${t.to}">${WEEKDAYS[busiest]}</tspan></text>
  <g>
    ${bars}
  </g>
</svg>
`
}

// Streaks, active days and contributions per weekday, from the contribution calendar.

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const DAY = 86400000

function shortDate(iso, withYear) {
  const d = new Date(`${iso}T00:00:00Z`)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${withYear ? `, ${d.getUTCFullYear()}` : ''}`
}

export function range(start, end) {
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

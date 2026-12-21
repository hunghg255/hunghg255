// The strip for AI-assisted commits: the share of this year's commits, and a
// bar split by tool. Drawn in ink on the tile's color.

const fmt = (n) => n.toLocaleString('en-US')
const SHADES = [1, 0.62, 0.4, 0.26, 0.16]

export function aiTile(ai, w, h, ink, label, big) {
  const used = ai.tools.reduce((s, t) => s + t.commits, 0)
  const pct = Math.min(100, Math.round((used / ai.total) * 100))
  const barX = 330
  const barW = w - barX - 26
  let x = barX
  const segments = ai.tools
    .map((t, i) => {
      const sw = (t.commits / used) * barW
      const seg = `<rect x="${x.toFixed(1)}" y="40" width="${Math.max(sw, 0.5).toFixed(1)}" height="22" fill="${ink}" fill-opacity="${SHADES[i] ?? 0.12}"><title>${t.name}: ${fmt(t.commits)} commits</title></rect>`
      x += sw
      return seg
    })
    .join('\n      ')
  let lx = barX
  const legend = ai.tools
    .map((t, i) => {
      const item = `<rect x="${lx}" y="${h - 42}" width="11" height="11" rx="3" fill="${ink}" fill-opacity="${SHADES[i] ?? 0.12}"/>
    <text x="${lx + 19}" y="${h - 32}" class="mono legend" fill="${ink}">${t.name} <tspan font-weight="700">${fmt(t.commits)}</tspan></text>`
      lx += 34 + (t.name.length + fmt(t.commits).length) * 8.2
      return item
    })
    .join('\n    ')
  return `${label(`AI-ASSISTED · ${ai.year}`, ink)}
    ${big(`${pct}%`, 150, 64, h - 26, ink)}
    <text x="176" y="${h - 50}" class="mid" fill="${ink}">${fmt(used)} of</text>
    <text x="176" y="${h - 28}" class="mid" fill="${ink}">${fmt(ai.total)} commits</text>
    <clipPath id="ai-bar"><rect x="${barX}" y="40" width="${barW}" height="22" rx="11"/></clipPath>
    <g clip-path="url(#ai-bar)">
      ${segments || `<rect x="${barX}" y="40" width="${barW}" height="22" fill="${ink}" fill-opacity="0.12"/>`}
    </g>
    ${legend}`
}

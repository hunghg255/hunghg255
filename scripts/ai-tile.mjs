// The strip for AI-assisted commits: the share of this year's commits, and a
// bar split by tool, one color per tool.

const fmt = (n) => n.toLocaleString('en-US')

/** c: { text, muted, accent, bg, colors } — colors in tool order, bg separates segments. */
export function aiTile(ai, w, h, c, label, big) {
  const ink = c.text
  const used = ai.tools.reduce((s, t) => s + t.commits, 0)
  const pct = Math.min(100, Math.round((used / ai.total) * 100))
  const barX = 380
  const barW = w - barX - 26
  let x = barX
  const segments = ai.tools
    .map((t, i) => {
      const sw = (t.commits / used) * barW
      const seg = `<rect x="${x.toFixed(1)}" y="58" width="${Math.max(sw, 0.5).toFixed(1)}" height="22" fill="${c.colors[i % c.colors.length]}" stroke="${c.bg}" stroke-width="2"><title>${t.name}: ${fmt(t.commits)} commits</title></rect>`
      x += sw
      return seg
    })
    .join('\n      ')
  let lx = barX
  const legend = ai.tools
    .map((t, i) => {
      const item = `<rect x="${lx}" y="${h - 40}" width="11" height="11" rx="3" fill="${c.colors[i % c.colors.length]}"/>
    <text x="${lx + 19}" y="${h - 30}" class="mono legend" fill="${ink}">${t.name} <tspan font-weight="700">${fmt(t.commits)}</tspan></text>`
      lx += 34 + (t.name.length + fmt(t.commits).length) * 8.2
      return item
    })
    .join('\n    ')
  return `${label(`AI-ASSISTED · ${ai.year}`, c.muted)}
    ${big(`${pct}%`, 170, 72, h - 26, c.accent)}
    <text x="206" y="${h - 50}" class="mid" fill="${ink}">${fmt(used)} of</text>
    <text x="206" y="${h - 28}" class="mid" fill="${ink}">${fmt(ai.total)} commits</text>
    <clipPath id="ai-bar"><rect x="${barX}" y="58" width="${barW}" height="22" rx="11"/></clipPath>
    <g clip-path="url(#ai-bar)">
      ${segments || `<rect x="${barX}" y="58" width="${barW}" height="22" fill="${c.muted}" fill-opacity="0.3"/>`}
    </g>
    ${legend}`
}

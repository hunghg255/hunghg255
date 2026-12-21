// Commits made with an AI coding tool this year, found by the trailer or
// address each tool writes into the commit message, through commit search.
// Commits without such a mark can't be told apart, so this is a lower bound.

export const AI_TOOLS = [
  { name: 'Claude', mark: '"noreply@anthropic.com"' },
  { name: 'Cursor', mark: '"cursoragent@cursor.com"' },
  { name: 'Copilot', mark: '"Copilot@users.noreply.github.com"' },
  { name: 'Codex', mark: '"noreply@openai.com"' },
  { name: 'Gemini', mark: '"gemini-code-assist"' },
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function count(q, token) {
  const url = `https://api.github.com/search/commits?per_page=1&q=${encodeURIComponent(q)}`
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      headers: { authorization: `bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'readme-stats' },
    })
    if ((res.status === 403 || res.status === 429 || res.status >= 500) && attempt < 4) {
      await sleep(20000 * attempt)
      continue
    }
    if (!res.ok) throw new Error(`commit search ${res.status}: ${await res.text()}`)
    return (await res.json()).total_count
  }
}

/** { year, total, tools: [{ name, commits }] }, or null when search fails. */
export async function aiCommits(user, year, token) {
  try {
    const range = `author:${user} author-date:${year}-01-01..${year}-12-31`
    const total = await count(range, token)
    const tools = []
    for (const tool of AI_TOOLS) {
      await sleep(2500) // the search API allows 30 requests a minute
      tools.push({ name: tool.name, commits: await count(`${range} ${tool.mark}`, token) })
    }
    return { year, total, tools: tools.filter((t) => t.commits > 0).sort((a, b) => b.commits - a.commits) }
  } catch (error) {
    console.warn(`AI commits skipped: ${error.message}`)
    return null
  }
}

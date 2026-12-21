// This year's commits by repository, and the languages of those commits (each
// repository counts as its main language). Private repositories are never named.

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

// Repositories without a language and the languages past `limit` share one "Other".
export function languages(repos, limit) {
  const by = new Map()
  let other = 0
  for (const r of repos) {
    if (r.language === 'Other') {
      other += r.commits
      continue
    }
    const l = by.get(r.language) ?? { name: r.language, color: r.color, commits: 0 }
    l.commits += r.commits
    by.set(r.language, l)
  }
  const sorted = [...by.values()].sort((a, b) => b.commits - a.commits)
  const keep = sorted.length + (other > 0 ? 1 : 0) <= limit ? sorted.length : limit - 1
  other += sorted.slice(keep).reduce((s, l) => s + l.commits, 0)
  const out = sorted.slice(0, keep)
  return other > 0 ? [...out, { name: 'Other', color: '#8b949e', commits: other }] : out
}

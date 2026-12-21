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

export function languages(repos, limit) {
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

// Rewrites the projects block of README.md (between the projects:start and
// projects:end markers): repos built on myzig, libraries built on napi-zig,
// and npm downloads: daily to yearly totals, and the 10 most downloaded packages of the past week.
// Run by .github/workflows/update-readme.yml every Monday; needs Node 18+.
import { readFile, writeFile } from 'node:fs/promises';

const USER = 'hunghg255';
const README = new URL('../README.md', import.meta.url);
const TOP_PACKAGES = 10;
// npm download totals over every package: badge label and number of days,
// counted back from the last day npm has (as its last-day ... last-year do).
const PERIODS = { daily: 1, weekly: 7, monthly: 30, yearly: 365 };
// Only repos pushed within this many days are checked for myzig / napi-zig.
const RECENT_DAYS = 400;

// Repos always listed under myzig / napi-zig, whether or not the scan finds
// them (outside this account, or built in a way it doesn't detect).
const EXTRA_MYZIG = [
  {
    full_name: 'BM-Hospital/bm-relay',
    description: 'Desktop app for coding agents (Claude Code, Codex, Gemini CLI...) over ACP.',
  },
];
const EXTRA_NAPI_ZIG = [
  { full_name: `${USER}/bm-pdf-view`, description: 'PDF viewer for React, rendered by PDFium in WebAssembly.' },
];

// Short descriptions shown in the tables, by repo or npm package name. A repo
// missing here falls back to its GitHub description, then its package.json's;
// a package to its npm description, then the first sentence of its README.
const DESCRIPTIONS = {
  myzig: 'Desktop apps in Zig, with native UI drawn on the GPU or a web frontend.',
  'my-monitor': 'Activity monitor for Windows, with a panel in the taskbar.',
  mycode: 'Small, fast code editor with a native GPU-drawn UI.',
  'notes-markdown': 'Local-first Markdown notes app, Obsidian-style.',
  'windows-screenshot': 'Screenshot and annotation tool for Windows.',
  myconnection: 'SSH terminal and SFTP / SCP / FTP client for your VPS.',
  mydatabase: 'Native database client with pure-Zig drivers.',
  myexplorer: 'Fast, native file explorer for Windows.',
  myport: 'See and manage the ports in use.',
  ctun: 'Tunnel your local server to the world with Cloudflare, as a CLI or a desktop app.',
  'napi-zig': 'Write Node.js native addons in plain Zig.',
  'napi-zig-image': 'Image processing for Node.js, a port of @napi-rs/image.',
  'bm-pdf': 'pdf-lib rewritten with a Zig PDF engine.',
  'bm-render': 'Turn node trees or HTML + CSS into PNG, SVG and PDF.',
  'napi-zig-system-ocr': 'OCR with the system engine (Vision, Windows.Media.Ocr) or Tesseract in WebAssembly.',
};

// Prebuilt per-platform binaries of a package, not packages of their own.
const PLATFORM_PACKAGE = /-(darwin|linux|win32|wasm32|android|freebsd|openbsd|sunos)-/;

const ghHeaders = {
  Accept: 'application/vnd.github+json',
  'User-Agent': `${USER}-readme`,
  ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
};

async function getJson(url, headers) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers });
    if (res.status === 404) return null;
    if (res.ok) return res.json();
    if (attempt >= 5 || (res.status !== 429 && res.status < 500)) {
      throw new Error(`${res.status} ${res.statusText}: ${url}`);
    }
    const retryAfter = Number(res.headers.get('retry-after')) || 0;
    await new Promise((r) => setTimeout(r, Math.max(retryAfter * 1000, 5000 * attempt)));
  }
}

async function getRaw(repo, path) {
  const res = await fetch(`https://api.github.com/repos/${USER}/${repo}/contents/${path}`, {
    headers: { ...ghHeaders, Accept: 'application/vnd.github.raw' },
  });
  return res.ok ? res.text() : '';
}

async function listRepos() {
  // REPOS=a,b,c checks only those repos (handy for a local test run).
  if (process.env.REPOS) {
    return Promise.all(
      process.env.REPOS.split(',').map((r) => getJson(`https://api.github.com/repos/${USER}/${r}`, ghHeaders)),
    );
  }
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await getJson(
      `https://api.github.com/users/${USER}/repos?type=owner&per_page=100&page=${page}`,
      ghHeaders,
    );
    repos.push(...batch);
    if (batch.length < 100) return repos;
  }
}

async function classifyRepos() {
  const since = Date.now() - RECENT_DAYS * 864e5;
  const repos = (await listRepos()).filter(
    (r) => r && !r.archived && !r.private && Date.parse(r.pushed_at) >= since,
  );
  const myzig = [];
  const napiZig = [];
  await Promise.all(
    repos.map(async (repo) => {
      if (repo.name === 'myzig' || repo.name === 'napi-zig') {
        (repo.name === 'myzig' ? myzig : napiZig).push({ repo, pkg: null });
        return;
      }
      const usesMyzig = (text) => /\.myzig\s*=/.test(text);
      const zon = await getRaw(repo.name, 'build.zig.zon');
      // A repo whose main project is something else (a Node CLI, say) may
      // keep its myzig app in desktop/.
      const appZon = usesMyzig(zon) ? zon : await getRaw(repo.name, 'desktop/build.zig.zon');
      const zig = zon || appZon || (await getRaw(repo.name, 'build.zig'));
      if (!zig) return;
      const pkgText = await getRaw(repo.name, 'package.json');
      let pkg = null;
      try {
        pkg = pkgText ? JSON.parse(pkgText) : null;
      } catch {}
      if (usesMyzig(appZon)) myzig.push({ repo, pkg });
      else if (/\.napi\s*=/.test(zon) || /napi/.test(pkgText)) napiZig.push({ repo, pkg });
    }),
  );
  // The framework first, then by stars.
  const order = (list, first) =>
    list.sort(
      (a, b) =>
        (b.repo.name === first) - (a.repo.name === first) ||
        b.repo.stargazers_count - a.repo.stargazers_count ||
        a.repo.name.localeCompare(b.repo.name),
    );
  for (const [list, extras] of [
    [myzig, EXTRA_MYZIG],
    [napiZig, EXTRA_NAPI_ZIG],
  ]) {
    for (const { full_name, description } of extras) {
      if (list.some(({ repo }) => repo.full_name === full_name)) continue;
      const name = full_name.split('/')[1];
      list.push({ repo: { name, full_name, description, html_url: `https://github.com/${full_name}`, stargazers_count: 0 } });
    }
  }
  return { myzig: order(myzig, 'myzig'), napiZig: order(napiZig, 'napi-zig') };
}

async function npmPackages() {
  const names = [];
  for (let from = 0; ; from += 250) {
    const res = await getJson(
      `https://registry.npmjs.org/-/v1/search?text=maintainer:${USER}&size=250&from=${from}`,
    );
    names.push(...res.objects.map((o) => o.package));
    if (names.length >= res.total || res.objects.length === 0) break;
  }
  const packages = names.filter((p) => !PLATFORM_PACKAGE.test(p.name));

  const daily = await dailyDownloads(packages.map((p) => p.name));
  const sumLast = (days, counts = []) => counts.slice(-days).reduce((sum, n) => sum + n, 0);
  const totals = Object.fromEntries(
    Object.entries(PERIODS).map(([label, days]) => [
      label,
      Object.values(daily).reduce((sum, counts) => sum + sumLast(days, counts), 0),
    ]),
  );

  const ranked = packages
    .map((p) => ({ ...p, downloads: sumLast(PERIODS.weekly, daily[p.name]) }))
    .sort((a, b) => b.downloads - a.downloads);
  const top = ranked.slice(0, TOP_PACKAGES);
  await Promise.all(
    top.map(async (p) => {
      p.summary = DESCRIPTIONS[p.name] ?? plain(p.description);
      if (p.summary.length < 15) {
        const doc = await getJson(`https://registry.npmjs.org/${p.name.replace('/', '%2F')}`);
        p.summary = firstSentence(doc?.readme);
      }
    }),
  );
  return { top, totals, count: packages.length };
}

// Each package's downloads per day over the last year, oldest first, so one
// request per package covers every period. The bulk endpoint takes up to 128
// unscoped names; scoped ones go one by one, spaced out for npm's rate limit.
async function dailyDownloads(names) {
  const days = (res) => (res?.downloads ?? []).map((d) => d.downloads);
  const daily = {};
  const unscoped = names.filter((name) => !name.startsWith('@'));
  for (let i = 0; i < unscoped.length; i += 128) {
    const chunk = unscoped.slice(i, i + 128);
    const res = await getJson(`https://api.npmjs.org/downloads/range/last-year/${chunk.join(',')}`);
    for (const name of chunk) daily[name] = days(chunk.length === 1 ? res : res?.[name]);
  }
  for (const name of names.filter((name) => name.startsWith('@'))) {
    daily[name] = days(await getJson(`https://api.npmjs.org/downloads/range/last-year/${name}`));
    await new Promise((r) => setTimeout(r, 500));
  }
  return daily;
}

const compact = (n) =>
  n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(n);

// Plain text from a description that may hold HTML or Markdown, cut to one line.
function plain(text = '') {
  const s = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/^\s*#+\s*/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > 100 ? `${s.slice(0, 97).trimEnd()}...` : s;
}

// The first line of prose in a README: not a heading, badge, image, HTML or code.
function firstSentence(readme = '') {
  let fenced = false;
  for (const line of readme.split('\n')) {
    if (line.trim().startsWith('```')) fenced = !fenced;
    if (fenced || /^\s*(#|<|!\[|\[!\[|>|\||-{3}|={3}|[-*+] )/.test(line)) continue;
    const text = plain(line);
    if (text.length >= 15) return text;
  }
  return '';
}

function repoTable(list) {
  const rows = list.map(({ repo, pkg }) => {
    const desc = DESCRIPTIONS[repo.name] ?? plain(repo.description || pkg?.description);
    const stars = `<img alt="stars" src="https://img.shields.io/github/stars/${repo.full_name}?style=flat&label=stars&color=0a7bbb">`;
    return `| [${repo.name}](${repo.html_url}) | ${stars} | ${desc} |`;
  });
  return ['| Project | Stars | Description |', '|---|---|---|', ...rows].join('\n');
}

function totalBadges(totals) {
  return Object.keys(PERIODS)
    .map(
      (label) =>
        `<img alt="${label} downloads" src="https://img.shields.io/badge/${label}-${encodeURIComponent(
          compact(totals[label]),
        )}-0a7bbb?logo=npm">`,
    )
    .join(' ');
}

function packageTable(top) {
  const rows = top.map((p) => {
    const badge = `<img alt="downloads" src="https://img.shields.io/badge/downloads-${encodeURIComponent(
      `${compact(p.downloads)}/week`,
    )}-4c1">`;
    return `| [\`${p.name}\`](https://www.npmjs.com/package/${p.name}) | ${badge} | ${p.summary} |`;
  });
  return ['| Package | Weekly downloads | Description |', '|---|---|---|', ...rows].join('\n');
}

const [{ myzig, napiZig }, npm] = await Promise.all([classifyRepos(), npmPackages()]);
const updated = new Date().toISOString().slice(0, 10);

const block = `<!-- projects:start -->
### 🖥️ Apps built with [myzig](https://github.com/${USER}/myzig)

${repoTable(myzig)}

### ⚡ Libraries built with [napi-zig](https://github.com/${USER}/napi-zig)

${repoTable(napiZig)}

### 📦 npm packages

${totalBadges(npm.totals)}

> Downloads across ${npm.count} packages. The ${TOP_PACKAGES} most downloaded last week ([all stats](https://npmstat.hunghg.me/)):

${packageTable(npm.top)}

<sub>Updated ${updated}, every Monday.</sub>
<!-- projects:end -->`;

const readme = await readFile(README, 'utf8');
const markers = /<!-- projects:start -->[\s\S]*<!-- projects:end -->/;
if (!markers.test(readme)) throw new Error('README.md has no projects:start / projects:end markers');
await writeFile(README, readme.replace(markers, () => block));
console.log(`myzig: ${myzig.length}, napi-zig: ${napiZig.length}, npm: ${npm.count} packages`);

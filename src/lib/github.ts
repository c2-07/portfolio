export interface GitHubProfile {
  login: string;
  name: string;
  bio: string;
  avatarUrl: string;
  location: string;
  publicRepos: number;
  followers: number;
  twitterUsername: string | null;
  htmlUrl: string;
}

export interface LastPush {
  repo: string;
  url: string;
  pushedAt: string;
  relative: string;
}

export interface PinnedRepo {
  name: string;
  fullName: string;
  description: string;
  url: string;
  homepageUrl: string | null;
  stars: number;
  language: string | null;
  languageColor: string;
}

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionsData {
  total: number;
  days: ContributionDay[];
  last30Days: ContributionDay[];
  last30Total: number;
}

export interface MergedPR {
  title: string;
  number: number;
  url: string;
  repoFullName: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  repoStars: number;
  repoLanguage: string | null;
  repoDescription: string;
  ownerAvatarUrl: string;
  mergedAt: string;
  additions: number | null;
  deletions: number | null;
}

export interface OssRepoGroup {
  fullName: string;
  owner: string;
  name: string;
  url: string;
  stars: number;
  language: string | null;
  description: string;
  ownerAvatarUrl: string;
  prs: MergedPR[];
  latestMergedAt: string;
  earliestMergedAt: string;
}

export interface RecentCommit {
  sha: string;
  shortSha: string;
  message: string;
  url: string;
  repoFullName: string;
  repoOwner: string;
  ownerAvatarUrl: string;
  date: string;
  additions: number | null;
  deletions: number | null;
}

export interface PublicRepo {
  name: string;
  fullName: string;
  description: string;
  url: string;
  homepageUrl: string | null;
  stars: number;
  language: string | null;
  languageColor: string;
  topics: string[];
  updatedAt: string;
}

export interface CommitsPageResult {
  ok: boolean;
  commits: RecentCommit[];
  page: number;
  totalCount: number;
  hasMore: boolean;
}

export interface GitHubPortfolioData {
  profile: GitHubProfile;
  lastPush: LastPush | null;
  pinnedRepos: PinnedRepo[];
  contributions: ContributionsData;
  allExternalPRs: MergedPR[];
  ossRepos: OssRepoGroup[];
  workRepos: OssRepoGroup[]; // repos not owned by user with > 10 stars
  recentCommits: RecentCommit[];
  totalCommitsCount: number;
}

export const GITHUB_USERNAME =
  (typeof process !== "undefined" && process.env.GITHUB_USERNAME) ||
  import.meta.env?.GITHUB_USERNAME ||
  "c2-07";

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Go: "#00ADD8",
  Rust: "#dea584",
  C: "#555555",
  "C++": "#f34b7d",
  Python: "#3572A5",
  Astro: "#ff5a03",
  Swift: "#F05138",
  Dart: "#00B4AB",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
};

const EXCLUDED_OSS_OWNERS = new Set(["vinaycodes17", "abhinavrao13"]);

const FALLBACK_DESCRIPTIONS: Record<string, string> = {
  zahard:
    "Full-stack AI assistant platform built with Astro, Vercel AI SDK, and PostgreSQL, accompanied by a native Rust CLI.",
  postOffice:
    "Full-stack temporary file sharing service featuring a React frontend, FastAPI backend, and Supabase authentication.",
  transferThing:
    "Fast LAN file and directory transfer CLI with automatic peer discovery over UDP broadcast.",
  portfolio:
    "Personal portfolio and logbook built with Astro, Tailwind CSS, and TypeScript.",
};

function hasGitHubToken(): boolean {
  return Boolean(
    (typeof process !== "undefined" && process.env.GITHUB_TOKEN) ||
      import.meta.env?.GITHUB_TOKEN,
  );
}

function getAuthHeaders(): Record<string, string> {
  const token =
    (typeof process !== "undefined" && process.env.GITHUB_TOKEN) ||
    import.meta.env?.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    "User-Agent": `portfolio-${GITHUB_USERNAME}`,
    Accept: "application/vnd.github+json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

const FETCH_TIMEOUT_MS = 6000;
const MAX_DIFF_BYTES = 512 * 1024; // 512 KB cap for .diff parsing
const MAX_COMMIT_STATS_CACHE = 500;

function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Response> {
  return fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function formatStarCount(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return stars.toLocaleString("en-US");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

async function fetchProfile(username: string): Promise<GitHubProfile> {
  try {
    const res = await fetchWithTimeout(`https://api.github.com/users/${username}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`Profile HTTP ${res.status}`);
    const u = await res.json();
    return {
      login: u.login || username,
      name: u.name || "Gourav",
      bio: u.bio || "",
      avatarUrl:
        u.avatar_url || `https://github.com/${username}.png?size=256`,
      location: u.location || "India",
      publicRepos: typeof u.public_repos === "number" ? u.public_repos : 0,
      followers: typeof u.followers === "number" ? u.followers : 0,
      twitterUsername: u.twitter_username || "gourav_cc",
      htmlUrl: u.html_url || `https://github.com/${username}`,
    };
  } catch {
    return {
      login: username,
      name: "Gourav",
      bio: "",
      avatarUrl: `https://github.com/${username}.png?size=256`,
      location: "India",
      publicRepos: 24,
      followers: 16,
      twitterUsername: "gourav_cc",
      htmlUrl: `https://github.com/${username}`,
    };
  }
}

async function fetchLastPush(username: string): Promise<LastPush | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/users/${username}/events/public?per_page=15`,
      { headers: getAuthHeaders() },
    );
    if (!res.ok) return null;
    const events = await res.json();
    if (!Array.isArray(events)) return null;
    const push = events.find((e) => e.type === "PushEvent");
    if (!push) return null;
    const repo = push.repo?.name || username;
    const sha = push.payload?.head;
    const url = sha
      ? `https://github.com/${repo}/commit/${sha}`
      : `https://github.com/${repo}`;
    return {
      repo,
      url,
      pushedAt: push.created_at,
      relative: formatRelativeTime(push.created_at),
    };
  } catch {
    return null;
  }
}

async function fetchPinnedRepos(username: string): Promise<PinnedRepo[]> {
  const token =
    (typeof process !== "undefined" && process.env.GITHUB_TOKEN) ||
    import.meta.env?.GITHUB_TOKEN;

  // Prefer GraphQL when token is present
  if (token) {
    try {
      const query = `
        query($login: String!) {
          user(login: $login) {
            pinnedItems(first: 6, types: REPOSITORY) {
              nodes {
                ... on Repository {
                  name
                  nameWithOwner
                  description
                  url
                  homepageUrl
                  stargazerCount
                  primaryLanguage { name color }
                }
              }
            }
          }
        }
      `;
      const res = await fetchWithTimeout("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          ...getAuthHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables: { login: username } }),
      });
      if (res.ok) {
        const json = await res.json();
        const nodes = json?.data?.user?.pinnedItems?.nodes || [];
        if (nodes.length > 0) {
          return nodes.map((n: any) => {
            const safeHome = sanitizeHttpUrl(n.homepageUrl);
            return {
              name: n.name,
              fullName: n.nameWithOwner,
              description:
                n.description ||
                FALLBACK_DESCRIPTIONS[n.name] ||
                `${n.primaryLanguage?.name || "Open source"} project on GitHub.`,
              url: safeHome || n.url,
              homepageUrl: safeHome,
              stars: n.stargazerCount || 0,
              language: n.primaryLanguage?.name || null,
              languageColor:
                n.primaryLanguage?.color ||
                LANGUAGE_COLORS[n.primaryLanguage?.name] ||
                "#828282",
            };
          });
        }
      }
    } catch {
      // fall through to HTML scrape
    }
  }

  // Unauthenticated live fetch from github.com/<username>
  try {
    const res = await fetchWithTimeout(`https://github.com/${username}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PortfolioBot/1.0)" },
    });
    if (!res.ok) throw new Error(`Profile HTML HTTP ${res.status}`);
    const html = await res.text();
    const blocks =
      html.match(
        /<li[^>]*class="[^"]*pinned-item-list-item[^"]*"[\s\S]*?<\/li>/g,
      ) || [];

    const repos: PinnedRepo[] = [];
    for (const block of blocks) {
      const hrefMatch = block.match(/<a[^>]*href="(\/[^"]+)"/);
      const fullName = hrefMatch?.[1]?.replace(/^\//, "") || "";
      if (!fullName) continue;
      const name = fullName.split("/").pop() || fullName;
      const rawDesc =
        block
          .match(/<p class="pinned-item-desc[^"]*"[^>]*>([\s\S]*?)<\/p>/)?.[1]
          ?.replace(/<[^>]+>/g, "") || "";
      const desc = decodeHtmlEntities(rawDesc);
      const lang =
        block
          .match(/itemprop="programmingLanguage"[^>]*>([^<]+)<\/span>/)?.[1]
          ?.trim() || null;
      const langColor =
        block
          .match(
            /class="repo-language-color"[^>]*style="background-color:\s*([^";]+)/,
          )?.[1]
          ?.trim() ||
        (lang && LANGUAGE_COLORS[lang]) ||
        "#828282";
      const starsRaw =
        block
          .match(
            /href="[^"]+\/stargazers"[^>]*>[\s\S]*?<\/svg>\s*([\d,.kKmM]+)/,
          )?.[1]
          ?.trim() || "0";
      let stars = 0;
      if (/k$/i.test(starsRaw)) {
        stars = Math.round(parseFloat(starsRaw) * 1000);
      } else {
        stars = parseInt(starsRaw.replace(/,/g, ""), 10) || 0;
      }

      repos.push({
        name,
        fullName,
        description:
          desc ||
          FALLBACK_DESCRIPTIONS[name] ||
          `${lang || "Open source"} repository on GitHub.`,
        url: `https://github.com/${fullName}`,
        homepageUrl: null,
        stars,
        language: lang,
        languageColor: langColor,
      });
    }
    return repos;
  } catch {
    return [];
  }
}

function parseContributionCells(html: string): Map<string, ContributionDay> {
  const countById = new Map<string, number>();
  const tooltipRegex =
    /<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  let tm: RegExpExecArray | null;
  while ((tm = tooltipRegex.exec(html)) !== null) {
    const id = tm[1];
    const text = tm[2].trim();
    const numMatch = text.match(/^(\d+)\s+contribution/i);
    countById.set(id, numMatch ? parseInt(numMatch[1], 10) : 0);
  }

  const dayMap = new Map<string, ContributionDay>();
  const tdRegex = /<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = tdRegex.exec(html)) !== null) {
    const tag = m[0];
    const date = m[1];
    const levelStr = tag.match(/data-level="(\d)"/)?.[1] || "0";
    const id = tag.match(/id="([^"]+)"/)?.[1] || "";
    const level = Math.min(4, Math.max(0, parseInt(levelStr, 10))) as
      | 0
      | 1
      | 2
      | 3
      | 4;
    const count = countById.has(id)
      ? (countById.get(id) ?? 0)
      : level === 0
        ? 0
        : level * 2;
    dayMap.set(date, { date, count, level });
  }
  return dayMap;
}

function getDateInTimeZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function fetchContributions(
  username: string,
): Promise<ContributionsData> {
  try {
    const headers = {
      "User-Agent": "Mozilla/5.0 (compatible; PortfolioBot/1.0)",
    };
    const utcToday = getDateInTimeZone("UTC");
    const istToday = getDateInTimeZone("Asia/Kolkata");

    const [rollingRes, istRes] = await Promise.all([
      fetchWithTimeout(`https://github.com/users/${username}/contributions`, {
        headers,
      }),
      istToday > utcToday
        ? fetchWithTimeout(
            `https://github.com/users/${username}/contributions?to=${istToday}`,
            { headers },
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!rollingRes.ok) throw new Error(`Contributions HTTP ${rollingRes.status}`);
    const html = await rollingRes.text();

    const totalMatch = html.match(
      /([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i,
    );
    let total = totalMatch ? parseInt(totalMatch[1].replace(/,/g, ""), 10) : 0;

    const dayMap = parseContributionCells(html);

    // Between 00:00 and 05:30 IST, IST is 1 day ahead of GitHub's default UTC calendar.
    // Merge the IST today cell so midnight-to-dawn pushes appear on today's IST date immediately.
    if (istRes && istRes.ok) {
      const istHtml = await istRes.text();
      const istMap = parseContributionCells(istHtml);
      const istDay = istMap.get(istToday);
      if (istDay && !dayMap.has(istToday)) {
        dayMap.set(istToday, istDay);
        if (total > 0) total += istDay.count;
      }
    }

    const days = [...dayMap.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    const last30Days = days.slice(-30);
    const last30Total = last30Days.reduce((sum, d) => sum + d.count, 0);

    return {
      total: total || days.reduce((sum, d) => sum + d.count, 0),
      days,
      last30Days,
      last30Total,
    };
  } catch {
    return { total: 0, days: [], last30Days: [], last30Total: 0 };
  }
}

async function fetchExternalMergedPRs(
  username: string,
): Promise<{
  allExternalPRs: MergedPR[];
  ossRepos: OssRepoGroup[];
  workRepos: OssRepoGroup[];
}> {
  const headers = getAuthHeaders();
  try {
    const searchUrl = `https://api.github.com/search/issues?q=author:${encodeURIComponent(username)}+type:pr+is:merged+-user:${encodeURIComponent(username)}&per_page=100&sort=updated&order=desc`;
    const res = await fetchWithTimeout(searchUrl, { headers });
    if (!res.ok) throw new Error(`PR search HTTP ${res.status}`);
    const data = await res.json();
    const items: any[] = Array.isArray(data.items) ? data.items : [];

    // Fetch metadata for each unique repository in parallel
    const repoNames = [
      ...new Set(
        items.map((item) =>
          String(item.repository_url || "").replace(
            "https://api.github.com/repos/",
            "",
          ),
        ),
      ),
    ].filter(Boolean);

    const repoMetaMap = new Map<
      string,
      {
        stars: number;
        language: string | null;
        description: string;
        ownerAvatarUrl: string;
        htmlUrl: string;
      }
    >();

    // Batch-fetch repository metadata in a single Search API call (avoids burning 60/hr core quota)
    if (repoNames.length > 0) {
      const chunks: string[][] = [];
      for (let i = 0; i < repoNames.length; i += 10) {
        chunks.push(repoNames.slice(i, i + 10));
      }
      await Promise.all(
        chunks.map(async (chunk) => {
          const q = chunk.map((r) => `repo:${r}`).join("+");
          try {
            const r = await fetchWithTimeout(
              `https://api.github.com/search/repositories?q=${q}&per_page=100`,
              { headers },
            );
            if (!r.ok) return;
            const json = await r.json();
            for (const info of json.items || []) {
              const fn = String(info.full_name || "");
              const matchName =
                chunk.find((c) => c.toLowerCase() === fn.toLowerCase()) || fn;
              repoMetaMap.set(matchName, {
                stars: info.stargazers_count || 0,
                language: info.language || null,
                description: info.description || "",
                ownerAvatarUrl:
                  info.owner?.avatar_url ||
                  `https://github.com/${matchName.split("/")[0]}.png?size=64`,
                htmlUrl: info.html_url || `https://github.com/${matchName}`,
              });
            }
          } catch {
            // fall through to defaults below
          }
        }),
      );
    }

    // Ensure every repo has at least default metadata
    for (const fullName of repoNames) {
      if (!repoMetaMap.has(fullName)) {
        const owner = fullName.split("/")[0];
        repoMetaMap.set(fullName, {
          stars: 0,
          language: null,
          description: "",
          ownerAvatarUrl: `https://github.com/${owner}.png?size=64`,
          htmlUrl: `https://github.com/${fullName}`,
        });
      }
    }

    // Fetch additions/deletions for PRs only when authenticated (avoids burning 60/hr unauth core quota)
    const diffMap = new Map<
      string,
      { additions: number | null; deletions: number | null; mergedAt?: string }
    >();
    if (hasGitHubToken()) {
      await Promise.all(
        items.slice(0, 15).map(async (item) => {
          const fullName = String(item.repository_url || "").replace(
            "https://api.github.com/repos/",
            "",
          );
          const key = `${fullName}#${item.number}`;
          try {
            const prRes = await fetchWithTimeout(
              `https://api.github.com/repos/${fullName}/pulls/${item.number}`,
              { headers },
            );
            if (!prRes.ok) return;
            const prJson = await prRes.json();
            diffMap.set(key, {
              additions:
                typeof prJson.additions === "number" ? prJson.additions : null,
              deletions:
                typeof prJson.deletions === "number" ? prJson.deletions : null,
              mergedAt: prJson.merged_at || undefined,
            });
          } catch {
            // ignore individual PR diff fetch errors
          }
        }),
      );
    }

    const allExternalPRs: MergedPR[] = items
      .map((item) => {
        const fullName = String(item.repository_url || "").replace(
          "https://api.github.com/repos/",
          "",
        );
        const [repoOwner, repoName] = fullName.split("/");
        if (
          !repoOwner ||
          repoOwner.toLowerCase() === username.toLowerCase() ||
          EXCLUDED_OSS_OWNERS.has(repoOwner.toLowerCase())
        ) {
          return null;
        }
        const meta = repoMetaMap.get(fullName);
        const diff = diffMap.get(`${fullName}#${item.number}`);
        const mergedAt =
          diff?.mergedAt ||
          item.pull_request?.merged_at ||
          item.closed_at ||
          item.updated_at;
        return {
          title: item.title,
          number: item.number,
          url: item.html_url,
          repoFullName: fullName,
          repoOwner,
          repoName,
          repoUrl: meta?.htmlUrl || `https://github.com/${fullName}`,
          repoStars: meta?.stars ?? 0,
          repoLanguage: meta?.language ?? null,
          repoDescription: meta?.description ?? "",
          ownerAvatarUrl:
            meta?.ownerAvatarUrl ||
            `https://github.com/${repoOwner}.png?size=64`,
          mergedAt,
          additions: diff?.additions ?? null,
          deletions: diff?.deletions ?? null,
        } satisfies MergedPR;
      })
      .filter((x): x is MergedPR => x !== null)
      .sort(
        (a, b) =>
          new Date(b.mergedAt).getTime() - new Date(a.mergedAt).getTime(),
      );

    // Group by repo
    const groupMap = new Map<string, OssRepoGroup>();
    for (const pr of allExternalPRs) {
      const existing = groupMap.get(pr.repoFullName);
      if (existing) {
        existing.prs.push(pr);
        if (
          new Date(pr.mergedAt).getTime() >
          new Date(existing.latestMergedAt).getTime()
        ) {
          existing.latestMergedAt = pr.mergedAt;
        }
        if (
          new Date(pr.mergedAt).getTime() <
          new Date(existing.earliestMergedAt).getTime()
        ) {
          existing.earliestMergedAt = pr.mergedAt;
        }
      } else {
        groupMap.set(pr.repoFullName, {
          fullName: pr.repoFullName,
          owner: pr.repoOwner,
          name: pr.repoName,
          url: pr.repoUrl,
          stars: pr.repoStars,
          language: pr.repoLanguage,
          description: pr.repoDescription,
          ownerAvatarUrl: pr.ownerAvatarUrl,
          prs: [pr],
          latestMergedAt: pr.mergedAt,
          earliestMergedAt: pr.mergedAt,
        });
      }
    }

    const ossRepos = [...groupMap.values()].sort((a, b) => b.stars - a.stars);
    // Work section: OSS contributions to repos NOT owned by user with > 10 stars
    const workRepos = ossRepos.filter((r) => r.stars > 10);

    return { allExternalPRs, ossRepos, workRepos };
  } catch {
    return { allExternalPRs: [], ossRepos: [], workRepos: [] };
  }
}

// Bounded immutable per-commit diff stats cache (commit SHAs never change)
const commitStatsCache = new Map<
  string,
  { additions: number; deletions: number }
>();

function setCommitStatsCache(
  sha: string,
  stats: { additions: number; deletions: number },
) {
  if (commitStatsCache.size >= MAX_COMMIT_STATS_CACHE) {
    const oldestKey = commitStatsCache.keys().next().value;
    if (oldestKey) commitStatsCache.delete(oldestKey);
  }
  commitStatsCache.set(sha, stats);
}

async function fetchCommitStats(
  repoFullName: string,
  sha: string,
  headers: Record<string, string>,
): Promise<{ additions: number | null; deletions: number | null }> {
  const cached = commitStatsCache.get(sha);
  if (cached) return cached;

  // Use REST API when authenticated
  if (hasGitHubToken()) {
    try {
      const cRes = await fetchWithTimeout(
        `https://api.github.com/repos/${repoFullName}/commits/${sha}`,
        { headers },
      );
      if (cRes.ok) {
        const cJson = await cRes.json();
        if (
          typeof cJson.stats?.additions === "number" &&
          typeof cJson.stats?.deletions === "number"
        ) {
          const stats = {
            additions: cJson.stats.additions,
            deletions: cJson.stats.deletions,
          };
          setCommitStatsCache(sha, stats);
          return stats;
        }
      }
    } catch {
      // fall through to .diff
    }
  }

  // Zero-rate-limit fallback: stream raw unified diff from github.com with a strict byte cap
  try {
    const res = await fetchWithTimeout(
      `https://github.com/${repoFullName}/commit/${sha}.diff`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; PortfolioBot/1.0)" } },
      4500,
    );
    if (!res.ok) return { additions: null, deletions: null };

    const contentLength = parseInt(res.headers.get("content-length") || "0", 10);
    if (contentLength > MAX_DIFF_BYTES) {
      res.body?.cancel().catch(() => {});
      return { additions: null, deletions: null };
    }

    const reader = res.body?.getReader();
    if (!reader) return { additions: null, deletions: null };

    const decoder = new TextDecoder();
    let totalBytes = 0;
    let leftover = "";
    let additions = 0;
    let deletions = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_DIFF_BYTES) {
        reader.cancel().catch(() => {});
        return { additions: null, deletions: null };
      }
      const chunk = leftover + decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");
      leftover = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("+") && !line.startsWith("+++")) additions++;
        else if (line.startsWith("-") && !line.startsWith("---")) deletions++;
      }
    }
    if (leftover) {
      if (leftover.startsWith("+") && !leftover.startsWith("+++")) additions++;
      else if (leftover.startsWith("-") && !leftover.startsWith("---")) deletions++;
    }

    const stats = { additions, deletions };
    setCommitStatsCache(sha, stats);
    return stats;
  } catch {
    return { additions: null, deletions: null };
  }
}

export async function fetchCommitsPage(
  username = GITHUB_USERNAME,
  page = 1,
  perPage = 10,
): Promise<CommitsPageResult> {
  const headers = getAuthHeaders();
  const safePage = Math.max(1, Math.min(100, Math.floor(page)));
  const safePerPage = Math.max(1, Math.min(30, Math.floor(perPage)));
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}&sort=author-date&order=desc&per_page=${safePerPage}&page=${safePage}`,
      { headers },
    );
    if (!res.ok) throw new Error(`Commits search HTTP ${res.status}`);
    const data = await res.json();
    const totalCount =
      typeof data.total_count === "number" ? data.total_count : 0;
    const items: any[] = Array.isArray(data.items) ? data.items : [];

    // Deduplicate by SHA within the batch, preferring non-fork repositories
    const bySha = new Map<string, any>();
    for (const item of items) {
      const sha = item.sha;
      if (!sha) continue;
      const existing = bySha.get(sha);
      if (!existing || (existing.repository?.fork && !item.repository?.fork)) {
        bySha.set(sha, item);
      }
    }

    const deduped = [...bySha.values()].sort(
      (a, b) =>
        new Date(b.commit?.author?.date || 0).getTime() -
        new Date(a.commit?.author?.date || 0).getTime(),
    );

    const commits = await Promise.all(
      deduped.map(async (item) => {
        const repoFullName = item.repository?.full_name || "";
        const repoOwner =
          item.repository?.owner?.login ||
          repoFullName.split("/")[0] ||
          username;
        const ownerAvatarUrl =
          item.repository?.owner?.avatar_url ||
          `https://github.com/${repoOwner}.png?size=64`;
        const message =
          String(item.commit?.message || "").split("\n")[0].trim() || "commit";
        const date =
          item.commit?.author?.date ||
          item.commit?.committer?.date ||
          new Date().toISOString();

        const stats =
          repoFullName && item.sha
            ? await fetchCommitStats(repoFullName, item.sha, headers)
            : { additions: null, deletions: null };
        const { additions, deletions } = stats;

        return {
          sha: item.sha,
          shortSha: String(item.sha).slice(0, 7),
          message,
          url:
            item.html_url ||
            `https://github.com/${repoFullName}/commit/${item.sha}`,
          repoFullName,
          repoOwner,
          ownerAvatarUrl,
          date,
          additions,
          deletions,
        } satisfies RecentCommit;
      }),
    );

    // GitHub Search API caps pagination at 1000 results
    const maxReachable = Math.min(totalCount, 1000);
    const hasMore =
      items.length === safePerPage && safePage * safePerPage < maxReachable;

    return {
      ok: true,
      commits,
      page: safePage,
      totalCount,
      hasMore,
    };
  } catch {
    return {
      ok: false,
      commits: [],
      page: safePage,
      totalCount: 0,
      hasMore: true,
    };
  }
}

const CACHE_TTL_MS = import.meta.env?.DEV ? 15 * 1000 : 60 * 1000;

const allReposCache = new Map<
  string,
  { repos: PublicRepo[]; expiresAt: number }
>();
const allReposInFlight = new Map<string, Promise<PublicRepo[]>>();

export async function fetchAllPublicRepos(
  username = GITHUB_USERNAME,
): Promise<PublicRepo[]> {
  const key = username.toLowerCase();
  const cached = allReposCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.repos;
  }

  const existing = allReposInFlight.get(key);
  if (existing) return existing;

  const task = (async () => {
    const headers = getAuthHeaders();
    try {
      // In prod with GITHUB_TOKEN, use authenticated REST /repos (5,000 req/hr, no search-index lag).
      // In dev without a token, use public Search API (separate rate-limit bucket).
      const url = hasGitHubToken()
        ? `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100`
        : `https://api.github.com/search/repositories?q=user:${encodeURIComponent(username)}&sort=updated&order=desc&per_page=100`;
      const res = await fetchWithTimeout(url, { headers });
      if (res.ok) {
        const data = await res.json();
        const items: any[] = Array.isArray(data)
          ? data
          : Array.isArray(data.items)
            ? data.items
            : [];
        if (items.length > 0) {
          const repos = items
            .filter((r) => !r.fork && !r.private)
            .map((r) => {
              const lang = r.language || null;
              return {
                name: r.name,
                fullName: r.full_name,
                description:
                  r.description ||
                  FALLBACK_DESCRIPTIONS[r.name] ||
                  `${lang || "Open source"} repository on GitHub.`,
                url: r.html_url,
                homepageUrl: sanitizeHttpUrl(r.homepage),
                stars: r.stargazers_count || 0,
                language: lang,
                languageColor: (lang && LANGUAGE_COLORS[lang]) || "#828282",
                topics: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
                updatedAt: r.updated_at || r.pushed_at || "",
              } satisfies PublicRepo;
            });
          allReposCache.set(key, { repos, expiresAt: Date.now() + CACHE_TTL_MS });
          return repos;
        }
      }
    } catch {
      // fall through to zero-rate-limit web scrape
    }

    // Zero-rate-limit fallback from github.com/<username>?tab=repositories&type=source
    try {
      const res = await fetchWithTimeout(
        `https://github.com/${encodeURIComponent(username)}?tab=repositories&type=source`,
        {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; PortfolioBot/1.0)" },
        },
      );
      if (!res.ok) return cached?.repos ?? [];
      const html = await res.text();
      const blocks = html.match(/<li[^>]*itemprop="owns"[\s\S]*?<\/li>/g) || [];
      const repos: PublicRepo[] = [];
      for (const b of blocks) {
        const name = b
          .match(/itemprop="name codeRepository"[^>]*>([\s\S]*?)<\/a>/)?.[1]
          ?.trim();
        if (!name) continue;
        const rawDesc =
          b
            .match(/itemprop="description"[^>]*>([\s\S]*?)<\/p>/)?.[1]
            ?.replace(/<[^>]+>/g, "") || "";
        const desc = decodeHtmlEntities(rawDesc);
        const lang =
          b.match(/itemprop="programmingLanguage"[^>]*>([^<]+)<\/span>/)?.[1]?.trim() ||
          null;
        const langColor =
          b
            .match(
              /class="repo-language-color"[^>]*style="background-color:\s*([^";]+)/,
            )?.[1]
            ?.trim() ||
          (lang && LANGUAGE_COLORS[lang]) ||
          "#828282";
        const starsRaw =
          b
            .match(/href="[^"]+\/stargazers"[^>]*>[\s\S]*?<\/svg>\s*([\d,.kKmM]+)/)?.[1]
            ?.trim() || "0";
        const stars = /k$/i.test(starsRaw)
          ? Math.round(parseFloat(starsRaw) * 1000)
          : parseInt(starsRaw.replace(/,/g, ""), 10) || 0;
        const updatedAt = b.match(/<relative-time[^>]*datetime="([^"]+)"/)?.[1] || "";
        repos.push({
          name,
          fullName: `${username}/${name}`,
          description:
            desc ||
            FALLBACK_DESCRIPTIONS[name] ||
            `${lang || "Open source"} repository on GitHub.`,
          url: `https://github.com/${username}/${name}`,
          homepageUrl: null,
          stars,
          language: lang,
          languageColor: langColor,
          topics: [],
          updatedAt,
        });
      }
      if (repos.length > 0) {
        allReposCache.set(key, { repos, expiresAt: Date.now() + CACHE_TTL_MS });
      }
      return repos;
    } catch {
      return cached?.repos ?? [];
    }
  })();

  allReposInFlight.set(key, task);
  try {
    return await task;
  } finally {
    allReposInFlight.delete(key);
  }
}

// Per-username warm-instance cache + in-flight coalescing
const portfolioCache = new Map<
  string,
  { data: GitHubPortfolioData; expiresAt: number }
>();
const portfolioInFlight = new Map<string, Promise<GitHubPortfolioData>>();

export async function getGitHubPortfolioData(
  username = GITHUB_USERNAME,
): Promise<GitHubPortfolioData> {
  const key = username.toLowerCase();
  const cached = portfolioCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const existing = portfolioInFlight.get(key);
  if (existing) return existing;

  const task = (async () => {
    const [profile, lastPush, pinnedRepos, contributions, oss, commitsPage] =
      await Promise.all([
        fetchProfile(username),
        fetchLastPush(username),
        fetchPinnedRepos(username),
        fetchContributions(username),
        fetchExternalMergedPRs(username),
        fetchCommitsPage(username, 1, 10),
      ]);

    const prev = cached?.data;
    const newestCommit = commitsPage.commits[0];
    const commitAsPush: LastPush | null =
      newestCommit && newestCommit.date
        ? {
            repo: newestCommit.repoFullName,
            url: newestCommit.url,
            pushedAt: newestCommit.date,
            relative: formatRelativeTime(newestCommit.date),
          }
        : null;

    let freshestPush = lastPush ?? prev?.lastPush ?? null;
    if (
      commitAsPush &&
      (!freshestPush ||
        new Date(commitAsPush.pushedAt).getTime() >
          new Date(freshestPush.pushedAt).getTime())
    ) {
      freshestPush = commitAsPush;
    }
    if (freshestPush) {
      freshestPush = {
        ...freshestPush,
        relative: formatRelativeTime(freshestPush.pushedAt),
      };
    }

    const data: GitHubPortfolioData = {
      profile,
      lastPush: freshestPush,
      pinnedRepos:
        pinnedRepos.length > 0 ? pinnedRepos : (prev?.pinnedRepos ?? []),
      contributions:
        contributions.days.length > 0
          ? contributions
          : (prev?.contributions ?? contributions),
      allExternalPRs:
        oss.allExternalPRs.length > 0
          ? oss.allExternalPRs
          : (prev?.allExternalPRs ?? []),
      ossRepos: oss.ossRepos.length > 0 ? oss.ossRepos : (prev?.ossRepos ?? []),
      workRepos:
        oss.workRepos.length > 0 ? oss.workRepos : (prev?.workRepos ?? []),
      recentCommits:
        commitsPage.commits.length > 0
          ? commitsPage.commits
          : (prev?.recentCommits ?? []),
      totalCommitsCount:
        commitsPage.totalCount > 0
          ? commitsPage.totalCount
          : (prev?.totalCommitsCount ?? commitsPage.commits.length),
    };

    const ttl =
      data.allExternalPRs.length > 0 || data.recentCommits.length > 0
        ? CACHE_TTL_MS
        : 30 * 1000;

    portfolioCache.set(key, {
      data,
      expiresAt: Date.now() + ttl,
    });

    return data;
  })();

  portfolioInFlight.set(key, task);
  try {
    return await task;
  } finally {
    portfolioInFlight.delete(key);
  }
}

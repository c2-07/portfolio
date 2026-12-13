export const prerender = false;

import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { fetchAllPublicRepos, getGitHubPortfolioData } from "../lib/github";
import { AUTHOR, getBaseUrl } from "../lib/seo";

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = getBaseUrl(site);

  const [posts, github, allRepos] = await Promise.all([
    getCollection("blog"),
    getGitHubPortfolioData().catch(() => null),
    fetchAllPublicRepos().catch(() => []),
  ]);

  const sortedPosts = [...posts].sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  const lines: string[] = [
    `# ${AUTHOR.name} (${AUTHOR.handle})`,
    "",
    `> ${AUTHOR.bio}`,
    "",
    "## Profile",
    `- Name: ${AUTHOR.name} (GitHub: @${AUTHOR.handle}, X: ${AUTHOR.twitterHandle})`,
    `- Location: ${AUTHOR.location}`,
    `- Website: ${baseUrl}/`,
    `- Email: ${AUTHOR.email}`,
    `- GitHub: ${AUTHOR.github}`,
    `- LinkedIn: ${AUTHOR.linkedin}`,
    `- X (Twitter): ${AUTHOR.twitter}`,
    `- Resume: ${baseUrl}${AUTHOR.resumePath}`,
    "",
    "## Core Skills & Stack",
    "- Languages: C, C++, Go, TypeScript, JavaScript, Swift, Python, Java, HTML, CSS",
    "- Frameworks & Libraries: React, Astro, Tailwind CSS, FastAPI, SQLAlchemy, SQLModel, Pydantic, raylib, NumPy, Pandas, Matplotlib",
    "- Tools & Environments: Linux, macOS, Docker, Nix, Neovim",
    "",
    "## Site Pages",
    `- [Home](${baseUrl}/): Portfolio overview, live GitHub activity, open source contributions, tech stack, and writing.`,
    `- [Projects](${baseUrl}/projects): Pinned repositories and all public open source projects built by ${AUTHOR.name}.`,
    `- [Writing / Logs](${baseUrl}/logs): Technical notes, systems engineering articles, and personal logs.`,
    `- [Music](${baseUrl}/music): Live Spotify listening activity and public playlists.`,
    `- [RSS Feed](${baseUrl}/rss.xml): XML RSS feed of published articles.`,
    `- [Full LLM Context](${baseUrl}/llms-full.txt): Complete portfolio summary plus full markdown text of all published articles.`,
    "",
    "## Writing",
    ...sortedPosts.map((post) => {
      const date = post.data.pubDate.toISOString().slice(0, 10);
      const tags = post.data.tags.length > 0 ? ` [${post.data.tags.join(", ")}]` : "";
      return `- [${post.data.title}](${baseUrl}/logs/${post.id}) (${date})${tags}: ${post.data.description}`;
    }),
  ];

  const pinned = github?.pinnedRepos ?? [];
  if (pinned.length > 0) {
    lines.push("", "## Featured Projects");
    for (const repo of pinned) {
      const lang = repo.language ? ` (${repo.language})` : "";
      const stars = repo.stars > 0 ? ` · ${repo.stars} stars` : "";
      const home = repo.homepageUrl ? ` · Live: ${repo.homepageUrl}` : "";
      lines.push(
        `- [${repo.name}](https://github.com/${repo.fullName})${lang}${stars}: ${repo.description}${home}`,
      );
    }
  }

  const pinnedSet = new Set(pinned.map((r) => r.name.toLowerCase()));
  const extraRepos = allRepos.filter((r) => !pinnedSet.has(r.name.toLowerCase()));
  if (extraRepos.length > 0) {
    lines.push("", "## Other Public Repositories");
    for (const repo of extraRepos.slice(0, 20)) {
      const lang = repo.language ? ` (${repo.language})` : "";
      lines.push(`- [${repo.name}](${repo.url})${lang}: ${repo.description}`);
    }
  }

  const ossRepos = github?.ossRepos ?? [];
  if (ossRepos.length > 0) {
    lines.push("", "## Upstream Open Source Contributions");
    for (const repo of ossRepos) {
      const prCount = repo.prs.length;
      lines.push(
        `- [${repo.fullName}](${repo.url}) (${repo.stars} stars${repo.language ? `, ${repo.language}` : ""}): ${prCount} merged ${prCount === 1 ? "PR" : "PRs"}`,
      );
    }
  }

  return new Response(lines.join("\n") + "\n", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

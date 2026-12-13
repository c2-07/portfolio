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
    `# ${AUTHOR.name} (${AUTHOR.handle}) — Full Site Context`,
    "",
    `> ${AUTHOR.bio}`,
    "",
    "## Identity & Links",
    `- Name: ${AUTHOR.name}`,
    `- Handle: ${AUTHOR.handle}`,
    `- Location: ${AUTHOR.location}`,
    `- Canonical URL: ${baseUrl}/`,
    `- Email: ${AUTHOR.email}`,
    `- GitHub: ${AUTHOR.github}`,
    `- LinkedIn: ${AUTHOR.linkedin}`,
    `- X: ${AUTHOR.twitter}`,
    `- Resume: ${baseUrl}${AUTHOR.resumePath}`,
    "",
    "## Technical Stack",
    "- Languages: C, C++, Go, TypeScript, JavaScript, Swift, Python, Java, HTML, CSS",
    "- Frameworks & Libraries: React, Astro, Tailwind CSS, FastAPI, SQLAlchemy, SQLModel, Pydantic, raylib, NumPy, Pandas, Matplotlib",
    "- Tools & Environments: Linux, macOS, Docker, Nix, Neovim",
  ];

  const pinned = github?.pinnedRepos ?? [];
  if (pinned.length > 0) {
    lines.push("", "## Featured Projects");
    for (const repo of pinned) {
      const lang = repo.language ? ` (${repo.language})` : "";
      const stars = repo.stars > 0 ? ` · ${repo.stars} stars` : "";
      const home = repo.homepageUrl ? ` · Live: ${repo.homepageUrl}` : "";
      lines.push(
        `- ${repo.name} (https://github.com/${repo.fullName})${lang}${stars}: ${repo.description}${home}`,
      );
    }
  }

  if (allRepos.length > 0) {
    const pinnedSet = new Set(pinned.map((r) => r.name.toLowerCase()));
    const extraRepos = allRepos.filter((r) => !pinnedSet.has(r.name.toLowerCase()));
    if (extraRepos.length > 0) {
      lines.push("", "## All Other Public Repositories");
      for (const repo of extraRepos) {
        const lang = repo.language ? ` (${repo.language})` : "";
        const home = repo.homepageUrl ? ` · Live: ${repo.homepageUrl}` : "";
        lines.push(`- ${repo.name} (${repo.url})${lang}: ${repo.description}${home}`);
      }
    }
  }

  const ossRepos = github?.ossRepos ?? [];
  if (ossRepos.length > 0) {
    lines.push("", "## Upstream Open Source Contributions");
    for (const repo of ossRepos) {
      lines.push(
        `### ${repo.fullName} (${repo.url}) — ${repo.stars} stars`,
      );
      for (const pr of repo.prs) {
        lines.push(`- PR #${pr.number}: ${pr.title} (${pr.url})`);
      }
    }
  }

  lines.push("", "## Full Articles & Writing");
  for (const post of sortedPosts) {
    const date = post.data.pubDate.toISOString().slice(0, 10);
    const url = `${baseUrl}/logs/${post.id}`;
    lines.push(
      "",
      `---`,
      `### ${post.data.title}`,
      `- URL: ${url}`,
      `- Published: ${date}`,
      post.data.tags.length > 0 ? `- Tags: ${post.data.tags.join(", ")}` : "",
      `- Summary: ${post.data.description}`,
      "",
      (post.body || "").trim(),
    );
  }

  return new Response(lines.filter((l) => l !== null).join("\n") + "\n", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

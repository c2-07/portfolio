import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  priority: string;
}

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() || "https://goruavv.tech").replace(/\/+$/, "");
  const posts = (await getCollection("blog")).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  const latestPostDate = posts[0]
    ? (posts[0].data.updatedDate ?? posts[0].data.pubDate).toISOString().slice(0, 10)
    : undefined;

  const entries: SitemapEntry[] = [
    {
      loc: `${baseUrl}/`,
      lastmod: latestPostDate,
      changefreq: "daily",
      priority: "1.0",
    },
    {
      loc: `${baseUrl}/projects`,
      changefreq: "weekly",
      priority: "0.9",
    },
    {
      loc: `${baseUrl}/logs`,
      lastmod: latestPostDate,
      changefreq: "weekly",
      priority: "0.9",
    },
    {
      loc: `${baseUrl}/music`,
      changefreq: "daily",
      priority: "0.6",
    },
    ...posts.map((post) => {
      const lastmod = (post.data.updatedDate ?? post.data.pubDate)
        .toISOString()
        .slice(0, 10);
      return {
        loc: `${baseUrl}/logs/${post.id}`,
        lastmod,
        changefreq: "monthly" as const,
        priority: "0.8",
      };
    }),
  ];

  const urlsXml = entries
    .map((entry) => {
      const lines = [
        "  <url>",
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        `    <changefreq>${entry.changefreq}</changefreq>`,
        `    <priority>${entry.priority}</priority>`,
        "  </url>",
      ].filter(Boolean);
      return lines.join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlsXml,
    "</urlset>",
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

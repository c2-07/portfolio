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

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() || "https://goruavv.tech").replace(/\/+$/, "");
  const posts = (await getCollection("blog")).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  const itemsXml = posts
    .map((post) => {
      const link = `${baseUrl}/logs/${post.id}`;
      const pubDate = post.data.pubDate.toUTCString();
      const desc = post.data.description || post.data.title;
      return [
        "    <item>",
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <description>${escapeXml(desc)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>GouraV — Writing</title>",
    `    <link>${escapeXml(baseUrl)}/logs</link>`,
    `    <atom:link href="${escapeXml(baseUrl)}/rss.xml" rel="self" type="application/rss+xml" />`,
    "    <description>Technical notes, systems essays, and logs by Gourav (c2-07).</description>",
    "    <language>en-us</language>",
    itemsXml,
    "  </channel>",
    "</rss>",
  ].join("\n");

  return new Response(rss, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

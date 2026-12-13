export const prerender = false;

import type { APIRoute } from "astro";
import { fetchCommitsPage, GITHUB_USERNAME } from "../../lib/github";

export const GET: APIRoute = async ({ url }) => {
  const page = parseInt(url.searchParams.get("page") || "1", 10) || 1;
  const perPage = parseInt(url.searchParams.get("per_page") || "10", 10) || 10;

  const result = await fetchCommitsPage(GITHUB_USERNAME, page, perPage);

  if (!result.ok) {
    return new Response(
      JSON.stringify({
        error: "GitHub upstream temporarily unavailable",
        commits: [],
        page: result.page,
        totalCount: 0,
        hasMore: true,
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  }

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
};

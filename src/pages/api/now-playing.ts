export const prerender = false;

import type { APIRoute } from "astro";
import { getSpotifyActivity, type SpotifyActivity } from "../../lib/spotify";

let cachedLastPlayed: SpotifyActivity | null = null;

export const GET: APIRoute = async () => {
  try {
    const activity = await getSpotifyActivity();

    if (activity) {
      cachedLastPlayed = activity;
      return new Response(JSON.stringify(activity), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
    }

    const body = cachedLastPlayed
      ? { ...cachedLastPlayed, isPlaying: false }
      : { isPlaying: false };

    return new Response(JSON.stringify(body), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("Spotify API Error:", error);
    const body = cachedLastPlayed
      ? { ...cachedLastPlayed, isPlaying: false }
      : { isPlaying: false };
    return new Response(JSON.stringify(body), {
      status: cachedLastPlayed ? 200 : 500,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
};

const TOKEN_ENDPOINT = `https://accounts.spotify.com/api/token`;
const NOW_PLAYING_ENDPOINT = `https://api.spotify.com/v1/me/player/currently-playing`;
const RECENTLY_PLAYED_ENDPOINT = `https://api.spotify.com/v1/me/player/recently-played?limit=1`;
const SPOTIFY_TIMEOUT_MS = 5000;

export interface SpotifyActivity {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  albumImageUrl: string;
  songUrl: string;
}

function getSpotifyEnv() {
  const client_id =
    (typeof process !== "undefined" && process.env.SPOTIFY_CLIENT_ID) ||
    import.meta.env?.SPOTIFY_CLIENT_ID ||
    "";
  const client_secret =
    (typeof process !== "undefined" && process.env.SPOTIFY_CLIENT_SECRET) ||
    import.meta.env?.SPOTIFY_CLIENT_SECRET ||
    "";
  const refresh_token =
    (typeof process !== "undefined" && process.env.SPOTIFY_REFRESH_TOKEN) ||
    import.meta.env?.SPOTIFY_REFRESH_TOKEN ||
    "";
  return { client_id, client_secret, refresh_token };
}

export const getAccessToken = async () => {
  const { client_id, client_secret, refresh_token } = getSpotifyEnv();
  const basic = btoa(`${client_id}:${client_secret}`);
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token,
    }),
    signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Spotify token HTTP ${response.status}`);
  }
  return response.json();
};

export const getNowPlaying = async () => {
  const { client_id, client_secret, refresh_token } = getSpotifyEnv();
  if (!client_id || !client_secret || !refresh_token) {
    return null;
  }

  const token = await getAccessToken();

  if (!token?.access_token) {
    return null;
  }

  return fetch(NOW_PLAYING_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
    },
    signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
  });
};

function parseTrack(item: any, isPlaying: boolean): SpotifyActivity | null {
  if (!item || !item.name || !Array.isArray(item.artists)) return null;
  const artist = item.artists
    .map((a: { name?: string }) => a?.name)
    .filter(Boolean)
    .join(", ");
  return {
    isPlaying,
    title: String(item.name),
    artist,
    album: item.album?.name || "",
    albumImageUrl: item.album?.images?.[0]?.url || "",
    songUrl: item.external_urls?.spotify || "https://open.spotify.com",
  };
}

export async function getSpotifyActivity(): Promise<SpotifyActivity | null> {
  const { client_id, client_secret, refresh_token } = getSpotifyEnv();
  if (!client_id || !client_secret || !refresh_token) {
    return null;
  }

  try {
    const token = await getAccessToken();
    const accessToken = token?.access_token;
    if (!accessToken) return null;

    const authHeader = { Authorization: `Bearer ${accessToken}` };

    // 1. Check currently playing track
    const nowRes = await fetch(NOW_PLAYING_ENDPOINT, {
      headers: authHeader,
      signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
    });

    if (nowRes.ok && nowRes.status !== 204) {
      const nowJson = await nowRes.json();
      if (nowJson?.currently_playing_type === "track" && nowJson?.item) {
        const parsed = parseTrack(nowJson.item, Boolean(nowJson.is_playing));
        if (parsed) return parsed;
      }
    }

    // 2. Fall back to most recently played track
    const recentRes = await fetch(RECENTLY_PLAYED_ENDPOINT, {
      headers: authHeader,
      signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
    });

    if (recentRes.ok) {
      const recentJson = await recentRes.json();
      const firstTrack = recentJson?.items?.[0]?.track;
      if (firstTrack) {
        return parseTrack(firstTrack, false);
      }
    }

    return null;
  } catch {
    return null;
  }
}

const TOKEN_ENDPOINT = `https://accounts.spotify.com/api/token`;
const NOW_PLAYING_ENDPOINT = `https://api.spotify.com/v1/me/player/currently-playing`;
const RECENTLY_PLAYED_ENDPOINT = `https://api.spotify.com/v1/me/player/recently-played?limit=10`;
const SPOTIFY_TIMEOUT_MS = 5000;

export interface SpotifyActivity {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  albumImageUrl: string;
  songUrl: string;
  playedAt?: string;
}

export interface SpotifyOverview {
  current: SpotifyActivity | null;
  recentTracks: SpotifyActivity[];
}

export interface SpotifyArtist {
  name: string;
  url: string;
  imageUrl: string;
  genre: string;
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

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

export const getAccessToken = async () => {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAt) {
    return { access_token: cachedAccessToken.token };
  }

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
  const json = await response.json();
  if (json?.access_token) {
    const ttlMs = Math.max(60, (Number(json.expires_in) || 3600) - 300) * 1000;
    cachedAccessToken = {
      token: json.access_token,
      expiresAt: Date.now() + ttlMs,
    };
  }
  return json;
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

function parseTrack(
  item: any,
  isPlaying: boolean,
  playedAt?: string,
): SpotifyActivity | null {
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
    albumImageUrl:
      item.album?.images?.[1]?.url || item.album?.images?.[0]?.url || "",
    songUrl: item.external_urls?.spotify || "https://open.spotify.com",
    playedAt,
  };
}

function getDevDummySpotifyOverview(limit: number): SpotifyOverview {
  const now = Date.now();
  const tracks: SpotifyActivity[] = [
    {
      isPlaying: true,
      title: "Nights",
      artist: "Frank Ocean",
      album: "Blonde",
      albumImageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02c5649add07ed3720be9d5526",
      songUrl: "https://open.spotify.com/track/7eqoqGkKwgOaWNNHx90uEZ",
    },
    {
      isPlaying: false,
      title: "Let It Happen",
      artist: "Tame Impala",
      album: "Currents",
      albumImageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e029e1cfc756886ac782e363d79",
      songUrl: "https://open.spotify.com/track/2X485T9Z5Ly0xyaghN73ed",
      playedAt: new Date(now - 14 * 60 * 1000).toISOString(),
    },
    {
      isPlaying: false,
      title: "Instant Crush",
      artist: "Daft Punk, Julian Casablancas",
      album: "Random Access Memories",
      albumImageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e029b9b36b0e22870b9f542d937",
      songUrl: "https://open.spotify.com/track/2cGxRwrMyEAp8dEbuZaVv6",
      playedAt: new Date(now - 42 * 60 * 1000).toISOString(),
    },
    {
      isPlaying: false,
      title: "Midnight City",
      artist: "M83",
      album: "Hurry Up, We're Dreaming",
      albumImageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0290e9adff5f77dd1ff6d24e47",
      songUrl: "https://open.spotify.com/track/1eyzqe2QqGZUmfcPZtrIyt",
      playedAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      isPlaying: false,
      title: "Resonance",
      artist: "HOME",
      album: "Odyssey",
      albumImageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02f421e4ca838fe19d8cdf934a",
      songUrl: "https://open.spotify.com/track/1TuopWDIuDi1553081zvuU",
      playedAt: new Date(now - 4 * 60 * 60 * 1000).toISOString(),
    },
  ];
  const sliced = tracks.slice(0, limit);
  return { current: sliced[0] ?? null, recentTracks: sliced };
}

let lastKnownOverview: SpotifyOverview | null = null;

function fallbackOverview(limit: number): SpotifyOverview {
  if (!lastKnownOverview || lastKnownOverview.recentTracks.length === 0) {
    return { current: null, recentTracks: [] };
  }
  const tracks = lastKnownOverview.recentTracks
    .slice(0, limit)
    .map((t) => ({ ...t, isPlaying: false }));
  return { current: tracks[0] ?? null, recentTracks: tracks };
}

export async function getSpotifyOverview(
  limit = 5,
): Promise<SpotifyOverview> {
  const { client_id, client_secret, refresh_token } = getSpotifyEnv();
  if (!client_id || !client_secret || !refresh_token) {
    return import.meta.env?.DEV
      ? getDevDummySpotifyOverview(limit)
      : fallbackOverview(limit);
  }

  try {
    const token = await getAccessToken();
    const accessToken = token?.access_token;
    if (!accessToken) return fallbackOverview(limit);

    const authHeader = { Authorization: `Bearer ${accessToken}` };

    const [nowRes, recentRes] = await Promise.all([
      fetch(NOW_PLAYING_ENDPOINT, {
        headers: authHeader,
        signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
      }).catch(() => null),
      fetch(RECENTLY_PLAYED_ENDPOINT, {
        headers: authHeader,
        signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
      }).catch(() => null),
    ]);

    let nowTrack: SpotifyActivity | null = null;
    if (nowRes && nowRes.ok && nowRes.status !== 204) {
      const nowJson = await nowRes.json();
      if (nowJson?.currently_playing_type === "track" && nowJson?.item) {
        nowTrack = parseTrack(nowJson.item, Boolean(nowJson.is_playing));
      }
    }

    const recentTracks: SpotifyActivity[] = [];
    const seen = new Set<string>();

    // Only pin nowTrack at the top if actively playing; otherwise fall back to recently played
    if (nowTrack && nowTrack.isPlaying) {
      recentTracks.push(nowTrack);
      seen.add(nowTrack.songUrl);
    }

    if (recentRes && recentRes.ok) {
      const recentJson = await recentRes.json();
      const items = Array.isArray(recentJson?.items) ? recentJson.items : [];
      for (const entry of items) {
        if (recentTracks.length >= limit) break;
        const parsed = parseTrack(entry?.track, false, entry?.played_at);
        if (!parsed || seen.has(parsed.songUrl)) continue;
        seen.add(parsed.songUrl);
        recentTracks.push(parsed);
      }
    }

    // If paused track exists and recently-played was empty, still show the paused track as last listened
    if (recentTracks.length === 0 && nowTrack) {
      recentTracks.push({ ...nowTrack, isPlaying: false });
    }

    if (recentTracks.length === 0) {
      return fallbackOverview(limit);
    }

    const result: SpotifyOverview = {
      current:
        nowTrack && nowTrack.isPlaying ? nowTrack : (recentTracks[0] ?? null),
      recentTracks,
    };
    lastKnownOverview = result;
    return result;
  } catch {
    return fallbackOverview(limit);
  }
}

export async function getSpotifyActivity(): Promise<SpotifyActivity | null> {
  const { current } = await getSpotifyOverview(1);
  return current;
}

const TOP_ARTISTS_ENDPOINT = `https://api.spotify.com/v1/me/top/artists`;
let lastKnownTopArtists: SpotifyArtist[] = [];

function getDevDummyTopArtists(limit: number): SpotifyArtist[] {
  const artists: SpotifyArtist[] = [
    {
      name: "Frank Ocean",
      url: "https://open.spotify.com/artist/2h93pZq0e7k5yf4dywlkpM",
      imageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174ee3123e593174208f9754fab",
      genre: "alternative r&b",
    },
    {
      name: "Tame Impala",
      url: "https://open.spotify.com/artist/5INjqkS1o8h1imAzPqGZBb",
      imageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174e412a782245eb20d9626c601",
      genre: "psychedelic rock",
    },
    {
      name: "Daft Punk",
      url: "https://open.spotify.com/artist/4tZwfgrHOc3mvqYlEYSvVi",
      imageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174d3aa7cc0e419b6c459b08e8e",
      genre: "french house",
    },
    {
      name: "The Weeknd",
      url: "https://open.spotify.com/artist/1Xyo4u8uXC1ZmMpatF05PJ",
      imageUrl:
        "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174c1719ac9e6a75c1c25835018",
      genre: "r&b",
    },
    {
      name: "Ariana Grande",
      url: "https://open.spotify.com/artist/66CXWjxzNUsdJxJ2JdwvnR",
      imageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517468412f2d0177a9ebc265ff58",
      genre: "pop",
    },
    {
      name: "Taylor Swift",
      url: "https://open.spotify.com/artist/06HL4z0CvFAxyc27GXpf02",
      imageUrl:
        "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517412184bdd29403de54cb9d9c7",
      genre: "pop",
    },
  ];
  return artists.slice(0, limit);
}

export async function getTopArtists(limit = 6): Promise<SpotifyArtist[]> {
  const { client_id, client_secret, refresh_token } = getSpotifyEnv();
  if (!client_id || !client_secret || !refresh_token) {
    return import.meta.env?.DEV
      ? getDevDummyTopArtists(limit)
      : lastKnownTopArtists.slice(0, limit);
  }

  try {
    const token = await getAccessToken();
    const accessToken = token?.access_token;
    if (!accessToken) return lastKnownTopArtists.slice(0, limit);

    const authHeader = { Authorization: `Bearer ${accessToken}` };

    for (const range of ["short_term", "medium_term", "long_term"] as const) {
      const res = await fetch(
        `${TOP_ARTISTS_ENDPOINT}?time_range=${range}&limit=${limit}`,
        {
          headers: authHeader,
          signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
        },
      );
      if (!res.ok) {
        console.warn(`Spotify top/artists (${range}) HTTP ${res.status}`);
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const json = await res.json();
      const items = Array.isArray(json?.items) ? json.items : [];
      if (items.length === 0) continue;

      const parsed: SpotifyArtist[] = items
        .filter((a: any) => a?.name)
        .map((a: any) => ({
          name: String(a.name),
          url: a.external_urls?.spotify || "https://open.spotify.com",
          imageUrl: a.images?.[1]?.url || a.images?.[0]?.url || "",
          genre:
            Array.isArray(a.genres) && a.genres[0]
              ? String(a.genres[0]).toLowerCase()
              : "artist",
        }));

      if (parsed.length > 0) {
        lastKnownTopArtists = parsed;
        return parsed.slice(0, limit);
      }
    }

    return lastKnownTopArtists.slice(0, limit);
  } catch {
    return lastKnownTopArtists.slice(0, limit);
  }
}

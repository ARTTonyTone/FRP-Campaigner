export interface YouTubeSource {
  videoId?: string;
  playlistId?: string;
}

function secureUrl(value: string): URL | undefined {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : undefined;
  } catch { return undefined; }
}

export function parseYouTubeUrl(value: string): YouTubeSource | undefined {
  const url = secureUrl(value);
  if (!url) return;
  const host = url.hostname.toLowerCase();
  const isShort = host === 'youtu.be';
  if (!isShort && !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) return;
  const segments = url.pathname.split('/').filter(Boolean);
  let videoId: string | undefined;
  if (isShort && segments.length === 1) videoId = segments[0];
  else if (!isShort && url.pathname === '/watch') videoId = url.searchParams.get('v') ?? undefined;
  else if (!isShort && ['shorts', 'embed', 'live'].includes(segments[0]) && segments.length === 2) videoId = segments[1];
  else if (isShort || url.pathname !== '/playlist') return;
  const playlistId = url.searchParams.get('list') ?? undefined;
  if (videoId !== undefined && !/^[\w-]{11}$/.test(videoId)) return;
  if (playlistId !== undefined && !/^[\w-]{10,150}$/.test(playlistId)) return;
  return videoId || playlistId ? { videoId, playlistId } : undefined;
}

export function parseSpotifyUrl(value: string): string | undefined {
  const url = secureUrl(value);
  if (!url || url.hostname !== 'open.spotify.com') return;
  if (!/^\/(?:intl-[a-z]{2}\/)?(?:track|album|playlist|episode|show)\/[A-Za-z0-9]{22}\/?$/.test(url.pathname)) return;
  return `${url.origin}${url.pathname}`;
}

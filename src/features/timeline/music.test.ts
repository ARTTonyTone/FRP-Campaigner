import { describe, expect, it } from 'vitest';
import { parseSpotifyUrl, parseYouTubeUrl } from './music';

describe('music source URLs', () => {
  it('accepts YouTube videos, short links, and playlists', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({ videoId: 'dQw4w9WgXcQ', playlistId: undefined });
    expect(parseYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?t=40')?.videoId).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('https://www.youtube.com/playlist?list=PL123456789abcdefgh')?.playlistId).toBe('PL123456789abcdefgh');
  });
  it('rejects lookalike hosts, credentials, invalid IDs and unsafe schemes', () => {
    for (const value of ['https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ', 'https://youtube.com@evil.test/watch?v=dQw4w9WgXcQ', 'https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'http://youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=no', 'https://youtube.com/channel/dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ/extra']) expect(parseYouTubeUrl(value)).toBeUndefined();
  });
  it('accepts Spotify content links without tracking parameters', () => {
    expect(parseSpotifyUrl('https://open.spotify.com/track/1234567890123456789012?si=tracking')).toBe('https://open.spotify.com/track/1234567890123456789012');
    expect(parseSpotifyUrl('https://open.spotify.com/intl-en/playlist/1234567890123456789012')).toBeDefined();
    expect(parseSpotifyUrl('https://open.spotify.com.evil.test/track/1234567890123456789012')).toBeUndefined();
    expect(parseSpotifyUrl('https://open.spotify.com/track/nope')).toBeUndefined();
    expect(parseSpotifyUrl('https://user@open.spotify.com/track/1234567890123456789012')).toBeUndefined();
  });
});

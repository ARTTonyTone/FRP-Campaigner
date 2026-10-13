import { useCallback, useEffect, useRef, useState } from 'react';
import { getAsset } from '../../data/db';
import type { TimelineCard } from '../../types';
import { parseSpotifyUrl, parseYouTubeUrl } from './music';

export type MusicCard = Extract<TimelineCard, { kind: 'music' }>;
type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'stopped' | 'blocked' | 'unavailable' | 'error' | 'external';
interface YtPlayer {
  destroy(): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  setVolume(volume: number): void;
  loadVideoById(videoId: string): void;
  loadPlaylist(options: { list: string; listType: string; index: number }): void;
  cueVideoById(videoId: string): void;
  cuePlaylist(options: { list: string; listType: string; index: number }): void;
}
interface YtOptions {
  width: string;
  height: string;
  playerVars: Record<string, string | number>;
  events: {
    onReady(event: { target: YtPlayer }): void;
    onStateChange(event: { data: number }): void;
    onError(event: { data: number }): void;
    onAutoplayBlocked(): void;
  };
}
type YouTubeApi = { Player: new (element: HTMLElement, options: YtOptions) => YtPlayer };
type YouTubeWindow = Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };
let apiPromise: Promise<YouTubeApi> | undefined;

function youtubeApi(): Promise<YouTubeApi> {
  const win = window as YouTubeWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YouTubeApi>((resolve, reject) => {
    const oldCallback = win.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => { script.remove(); reject(new Error('YouTube could not connect. Check your connection, then try Play again.')); }, 15000);
    win.onYouTubeIframeAPIReady = () => {
      oldCallback?.();
      window.clearTimeout(timeout);
      if (win.YT?.Player) resolve(win.YT);
      else reject(new Error('YouTube is unavailable.'));
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => { window.clearTimeout(timeout); script.remove(); reject(new Error('YouTube could not connect. Check your connection, then try Play again.')); };
    document.head.append(script);
  }).catch(error => { apiPromise = undefined; throw error; });
  return apiPromise;
}

export function useMusicController() {
  const [current, setCurrent] = useState<MusicCard>();
  const [status, setStatus] = useState<PlaybackState>('idle');
  const [message, setMessage] = useState('Choose a music card to set the scene.');
  const [volume, setVolumeState] = useState(70);
  const [youtubeRequest, setYoutubeRequest] = useState<{ card: MusicCard; token: number }>();
  const youtubeHost = useRef<HTMLDivElement>(null);
  const player = useRef<YtPlayer | undefined>(undefined);
  const audio = useRef<HTMLAudioElement | undefined>(undefined);
  const objectUrl = useRef<string | undefined>(undefined);
  const sequence = useRef(0);
  const shouldPlay = useRef(false);
  const volumeRef = useRef(volume);
  const ready = useRef(false);
  const ytReadyTimeout = useRef<number | undefined>(undefined);

  const dispose = useCallback(() => {
    if (audio.current) {
      audio.current.onplaying = null;
      audio.current.onpause = null;
      audio.current.onerror = null;
      audio.current.onended = null;
      audio.current.onwaiting = null;
      audio.current.pause();
      audio.current.removeAttribute('src');
      audio.current.load();
      audio.current = undefined;
    }
    if (objectUrl.current) { URL.revokeObjectURL(objectUrl.current); objectUrl.current = undefined; }
    window.clearTimeout(ytReadyTimeout.current);
    if (player.current) { player.current.destroy(); player.current = undefined; }
    youtubeHost.current?.replaceChildren();
    ready.current = false;
  }, []);

  const play = useCallback((card: MusicCard) => {
    const token = ++sequence.current;
    dispose();
    shouldPlay.current = true;
    setYoutubeRequest(undefined);
    setCurrent(card);
    setStatus('loading');
    setMessage('Loading music…');
    if (card.source.type === 'spotify') {
      shouldPlay.current = false;
      const valid = parseSpotifyUrl(card.source.url);
      setStatus(valid ? 'external' : 'error');
      setMessage(valid ? 'Spotify plays in its own app. Open the link when you are ready.' : 'This Spotify link is invalid. Edit the card to update it.');
    } else if (card.source.type === 'youtube') {
      if (!parseYouTubeUrl(card.source.url)) { setStatus('error'); setMessage('This YouTube link is invalid. Edit the card to update it.'); return; }
      setYoutubeRequest({ card, token });
    } else {
      void getAsset(card.source.assetId).then(asset => {
        if (sequence.current !== token) return;
        if (!asset) { setStatus('unavailable'); setMessage('The audio file is missing. Edit this card and upload it again.'); return; }
        const element = new Audio();
        audio.current = element;
        objectUrl.current = URL.createObjectURL(asset.blob);
        element.src = objectUrl.current;
        element.volume = volumeRef.current / 100;
        element.onplaying = () => {
          if (sequence.current !== token) return;
          if (!shouldPlay.current) { element.pause(); return; }
          setStatus('playing'); setMessage('Playing uploaded audio');
        };
        element.onpause = () => { if (sequence.current === token && !element.ended) { setStatus('paused'); setMessage('Music paused'); } };
        element.onwaiting = () => { if (sequence.current === token && shouldPlay.current) { setStatus('loading'); setMessage('Buffering audio…'); } };
        element.onended = () => { if (sequence.current === token) { shouldPlay.current = false; setStatus('stopped'); setMessage('Track finished'); } };
        element.onerror = () => { if (sequence.current === token) { setStatus('error'); setMessage('This audio file could not play. Try another browser-supported audio file.'); } };
        if (!shouldPlay.current) { setStatus('paused'); setMessage('Music paused'); return; }
        void element.play().catch(error => {
          if (sequence.current !== token || !shouldPlay.current) return;
          setStatus(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'error');
          setMessage(error instanceof DOMException && error.name === 'NotAllowedError' ? 'Your browser needs a click to play audio. Press Play.' : 'The audio could not start. Press Play to retry.');
        });
      }).catch(() => { if (sequence.current === token) { setStatus('error'); setMessage('The audio file could not be read. Press Play to retry.'); } });
    }
  }, [dispose]);

  useEffect(() => {
    if (!youtubeRequest || youtubeRequest.card.source.type !== 'youtube') return;
    const { token } = youtubeRequest;
    const source = parseYouTubeUrl(youtubeRequest.card.source.url);
    if (!source) return;
    youtubeHost.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    void youtubeApi().then(api => {
      if (sequence.current !== token || !youtubeHost.current) return;
      const target = document.createElement('div');
      youtubeHost.current.replaceChildren(target);
      ytReadyTimeout.current = window.setTimeout(() => {
        if (sequence.current === token && !ready.current) { setStatus('unavailable'); setMessage('YouTube did not respond. Check your connection and press Play to retry.'); }
      }, 15000);
      player.current = new api.Player(target, {
        width: '100%', height: '220',
        playerVars: { playsinline: 1, origin: window.location.origin, controls: 1 },
        events: {
          onReady: event => {
            if (sequence.current !== token) { event.target.destroy(); return; }
            window.clearTimeout(ytReadyTimeout.current);
            ready.current = true;
            event.target.setVolume(volumeRef.current);
            if (source.videoId) {
              if (shouldPlay.current) event.target.loadVideoById(source.videoId);
              else event.target.cueVideoById(source.videoId);
            } else if (source.playlistId) {
              const options = { list: source.playlistId, listType: 'playlist', index: 0 };
              if (shouldPlay.current) event.target.loadPlaylist(options);
              else event.target.cuePlaylist(options);
            }
          },
          onStateChange: event => {
            if (sequence.current !== token) return;
            if (event.data === 1) {
              shouldPlay.current = true;
              setStatus('playing'); setMessage('Playing on YouTube');
            } else if (event.data === 2) { shouldPlay.current = false; setStatus('paused'); setMessage('Music paused'); }
            else if (event.data === 0) { shouldPlay.current = false; setStatus('stopped'); setMessage('Track finished'); }
            else if (event.data === 3 && shouldPlay.current) { setStatus('loading'); setMessage('Buffering YouTube…'); }
          },
          onError: event => {
            if (sequence.current !== token) return;
            setStatus('unavailable');
            setMessage([100, 101, 150].includes(event.data) ? 'This video is unavailable or cannot be embedded. Edit the card to choose another video.' : 'YouTube could not play this source. Check your connection or try another video.');
          },
          onAutoplayBlocked: () => {
            if (sequence.current !== token) return;
            setStatus('blocked'); setMessage('Your browser blocked playback. Press Play or use the visible YouTube player.');
          },
        },
      });
    }).catch(error => { if (sequence.current === token) { setStatus('unavailable'); setMessage(error instanceof Error ? error.message : 'YouTube is unavailable.'); } });
  }, [youtubeRequest]);

  const pause = useCallback(() => {
    shouldPlay.current = false;
    audio.current?.pause();
    if (ready.current) player.current?.pauseVideo();
    setStatus('paused'); setMessage('Music paused');
  }, []);

  const stop = useCallback(() => {
    sequence.current++;
    shouldPlay.current = false;
    setYoutubeRequest(undefined);
    dispose();
    setStatus('stopped'); setMessage('Music stopped');
  }, [dispose]);

  const resume = useCallback(() => {
    shouldPlay.current = true;
    if (audio.current) {
      const token = sequence.current;
      setStatus('loading'); setMessage('Starting music…');
      void audio.current.play().catch(error => {
        if (sequence.current !== token) return;
        setStatus(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'error');
        setMessage('Playback could not start. Try Play again or choose another music card.');
      });
    } else if (player.current && ready.current) {
      setStatus('loading'); setMessage('Starting YouTube…'); player.current.playVideo();
    } else if (current) play(current);
  }, [current, play]);

  const setVolume = useCallback((next: number) => {
    volumeRef.current = next;
    setVolumeState(next);
    if (audio.current) audio.current.volume = next / 100;
    if (ready.current) player.current?.setVolume(next);
  }, []);

  useEffect(() => () => { sequence.current++; shouldPlay.current = false; dispose(); }, [dispose]);

  return { current, status, message, volume, play, pause, resume, stop, setVolume, youtubeHost, youtubeVisible: Boolean(youtubeRequest) };
}

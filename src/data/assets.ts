import type { Asset } from '../types';

export const IMAGE_LIMIT = 15 * 1024 * 1024;
export const AUDIO_LIMIT = 100 * 1024 * 1024;
export const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp']);
export const AUDIO_MIMES = new Set(['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/webm', 'audio/flac', 'audio/x-flac']);

function inferMime(file: File): string {
  if (file.type) return file.type.toLowerCase().split(';')[0];
  const extensions: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp',
    mp3: 'audio/mpeg', mp4: 'audio/mp4', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac', aac: 'audio/aac',
  };
  return extensions[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? '';
}

/** Decode before persisting; a file extension or MIME alone does not prove valid media. */
export async function validateUpload(file: File, type: 'image' | 'audio'): Promise<Asset> {
  const mime = inferMime(file);
  const limit = type === 'image' ? IMAGE_LIMIT : AUDIO_LIMIT;
  if (file.size === 0) throw new Error('This file is empty. Choose a different file.');
  if (file.size > limit) throw new Error(`${type === 'image' ? 'Images' : 'Audio files'} must be smaller than ${limit / 1024 / 1024} MB.`);
  if (!(type === 'image' ? IMAGE_MIMES : AUDIO_MIMES).has(mime)) {
    throw new Error(type === 'image' ? 'Choose a PNG, JPEG, WebP, GIF, AVIF, or BMP image.' : 'Choose browser-playable MP3, WAV, OGG, M4A, AAC, FLAC, or WebM audio.');
  }
  const blob = file.type === mime ? file : new Blob([file], { type: mime });
  const url = URL.createObjectURL(blob);
  try {
    if (type === 'image') {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Image decoding timed out. Choose a smaller image.')), 15000);
        image.onload = () => {
          clearTimeout(timeout);
          if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 50_000_000) {
            reject(new Error('Choose a valid image smaller than 50 megapixels.'));
          } else resolve();
        };
        image.onerror = () => { clearTimeout(timeout); reject(new Error('This image could not be decoded. Choose a different image.')); };
        image.src = url;
      });
    } else {
      const audio = document.createElement('audio');
      if (!audio.canPlayType(mime)) throw new Error('Your browser cannot play this audio format. Try an MP3 or WAV file.');
      try {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Audio decoding timed out. Try a smaller file or an MP3.')), 15000);
          audio.onloadeddata = () => {
            clearTimeout(timeout);
            if (!Number.isFinite(audio.duration) || audio.duration <= 0) reject(new Error('This audio file has no playable duration.'));
            else resolve();
          };
          audio.onerror = () => { clearTimeout(timeout); reject(new Error('Your browser cannot decode this audio file. Try an MP3 or WAV file.')); };
          audio.preload = 'auto';
          audio.src = url;
          audio.load();
        });
      } finally {
        audio.onloadeddata = null; audio.onerror = null; audio.removeAttribute('src'); audio.load();
      }
    }
  } finally { URL.revokeObjectURL(url); }
  return { id: crypto.randomUUID(), name: file.name, type, mime, blob, createdAt: Date.now() };
}

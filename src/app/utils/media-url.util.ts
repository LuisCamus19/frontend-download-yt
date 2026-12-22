export type MediaPlatform = 'youtube' | 'x';

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const ALLOWED_X_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{6,}$/;
const YOUTUBE_PATH_REGEX = /^\/(shorts|live|embed|v)\/[A-Za-z0-9_-]{6,}\/?$/;
const YOUTU_BE_PATH_REGEX = /^\/[A-Za-z0-9_-]{6,}\/?$/;
const X_STATUS_PATH_REGEX =
  /^\/(?:[A-Za-z0-9_]{1,30}|i\/web)\/status\/\d{5,25}(?:\/video\/\d+)?\/?$/;

const SCHEME_PREFIX_REGEX = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//;
const PROTOCOL_LESS_MEDIA_REGEX =
  /^(www\.|m\.|music\.|mobile\.)?(youtube\.com|youtu\.be|x\.com|twitter\.com)\//i;

function hasInvalidCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function normalizeMediaUrl(raw: string): string {
  const trimmed = raw.trim();
  if (
    trimmed.length > 0 &&
    !SCHEME_PREFIX_REGEX.test(trimmed) &&
    PROTOCOL_LESS_MEDIA_REGEX.test(trimmed)
  ) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function detectMediaPlatform(raw: string): MediaPlatform | null {
  const normalized = normalizeMediaUrl(raw);
  if (normalized.length === 0 || normalized.length > 2048) {
    return null;
  }

  if (hasInvalidCharacters(normalized)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  if (parsed.username !== '' || parsed.password !== '' || parsed.port !== '') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();

  if (ALLOWED_YOUTUBE_HOSTS.has(hostname)) {
    if (hostname === 'youtu.be') {
      return YOUTU_BE_PATH_REGEX.test(parsed.pathname) ? 'youtube' : null;
    }

    if (parsed.pathname === '/watch') {
      const videoId = parsed.searchParams.get('v') ?? '';
      return VIDEO_ID_REGEX.test(videoId) ? 'youtube' : null;
    }

    return YOUTUBE_PATH_REGEX.test(parsed.pathname) ? 'youtube' : null;
  }

  if (ALLOWED_X_HOSTS.has(hostname)) {
    return X_STATUS_PATH_REGEX.test(parsed.pathname) ? 'x' : null;
  }

  return null;
}

export function isValidMediaUrl(raw: string): boolean {
  return detectMediaPlatform(raw) !== null;
}

export function extractYoutubeVideoId(raw: string): string | null {
  if (detectMediaPlatform(raw) !== 'youtube') {
    return null;
  }

  try {
    const parsed = new URL(normalizeMediaUrl(raw));
    const hostname = parsed.hostname.toLowerCase();

    if (hostname === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+|\/+$/g, '');
      return VIDEO_ID_REGEX.test(id) ? id : null;
    }

    if (parsed.pathname === '/watch') {
      const id = parsed.searchParams.get('v') ?? '';
      return VIDEO_ID_REGEX.test(id) ? id : null;
    }

    const match = /^\/(?:shorts|live|embed|v)\/([A-Za-z0-9_-]{6,})\/?$/.exec(parsed.pathname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

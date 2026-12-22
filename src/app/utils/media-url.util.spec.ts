import {
  detectMediaPlatform,
  extractYoutubeVideoId,
  isValidMediaUrl,
  normalizeMediaUrl,
} from './media-url.util';

describe('media-url.util', () => {
  it('detecta enlaces válidos de YouTube', () => {
    const validUrls = [
      'https://www.youtube.com/watch?v=s_PPyBDU6Yo&t=6s',
      'https://youtube.com/watch?v=N4nb6-pHy6k',
      'https://m.youtube.com/watch?v=N4nb6-pHy6k',
      'https://music.youtube.com/watch?v=N4nb6-pHy6k',
      'https://www.youtube.com/shorts/abcdef12345',
      'https://www.youtube.com/live/abcdef12345',
      'https://www.youtube.com/embed/abcdef12345',
      'https://youtu.be/N4nb6-pHy6k?si=abc',
      'www.youtube.com/watch?v=N4nb6-pHy6k',
    ];

    for (const url of validUrls) {
      expect(detectMediaPlatform(url)).withContext(url).toBe('youtube');
      expect(isValidMediaUrl(url)).withContext(url).toBeTrue();
    }
  });

  it('detecta enlaces válidos de X (Twitter)', () => {
    const validXUrls = [
      'https://x.com/usuario_1/status/1890123456789012345',
      'https://www.x.com/usuario/status/1890123456789012345?s=20',
      'https://mobile.x.com/usuario/status/1890123456789012345/video/1',
      'https://twitter.com/jack/status/200000',
      'https://x.com/i/status/1890123456789012345',
      'x.com/user/status/1890123456789012345',
    ];

    for (const url of validXUrls) {
      expect(detectMediaPlatform(url)).withContext(url).toBe('x');
      expect(isValidMediaUrl(url)).withContext(url).toBeTrue();
    }
  });

  it('normaliza enlaces sin protocolo de YouTube y X agregando https://', () => {
    expect(normalizeMediaUrl('  youtu.be/N4nb6-pHy6k  ')).toBe('https://youtu.be/N4nb6-pHy6k');
    expect(normalizeMediaUrl('  x.com/user/status/1890123456789012345  ')).toBe(
      'https://x.com/user/status/1890123456789012345',
    );
  });

  it('rechaza enlaces inválidos, no soportados o peligrosos', () => {
    const invalidUrls = [
      '',
      '   ',
      'https://www.youtube.com/about',
      'https://www.youtube.com/watch?v=',
      'https://x.com/elonmusk',
      'https://x.com/user/status/notanumber',
      'https://instagram.com/reel/abc12345/',
      'https://youtube.com.evil.com/watch?v=N4nb6-pHy6k',
      'https://x.com.evil.com/user/status/1890123456789012345',
      'https://youtube.com@evil.com/watch?v=N4nb6-pHy6k',
      'https://www.youtube.com:8080/watch?v=N4nb6-pHy6k',
      'ftp://www.youtube.com/watch?v=N4nb6-pHy6k',
      'http://169.254.169.254/latest/meta-data/',
    ];

    for (const url of invalidUrls) {
      expect(detectMediaPlatform(url)).withContext(url).toBeNull();
      expect(isValidMediaUrl(url)).withContext(url).toBeFalse();
    }
  });

  it('extrae el ID de video de YouTube para la vista previa', () => {
    expect(extractYoutubeVideoId('https://youtu.be/N4nb6-pHy6k?si=123')).toBe('N4nb6-pHy6k');
    expect(extractYoutubeVideoId('https://www.youtube.com/shorts/abcdef12345')).toBe('abcdef12345');
    expect(extractYoutubeVideoId('https://x.com/user/status/1890123456789012345')).toBeNull();
  });
});

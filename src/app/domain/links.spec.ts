import { describe, expect, it } from 'vitest';
import { parseLink } from './links';

describe('parseLink', () => {
  it.each([
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ?si=abc', 'youtube', 'dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ'],
    ['https://www.instagram.com/reel/C8abcDEF12_/?igsh=xyz', 'instagram', 'C8abcDEF12_', 'https://www.instagram.com/reel/C8abcDEF12_/'],
    ['https://m.facebook.com/reel/1234567890123', 'facebook', '1234567890123', 'https://www.facebook.com/reel/1234567890123'],
    ['https://www.facebook.com/share/r/1AbCdEfGhI/', 'facebook', 'share-1AbCdEfGhI', 'https://www.facebook.com/share/r/1AbCdEfGhI/'],
  ])('reads a clip from %s', (input, platform, mediaId, url) => {
    expect(parseLink(input)).toMatchObject({ kind: 'clip', platform, mediaId, url });
  });

  it.each([
    ['https://www.youtube.com/@veritasium/shorts', 'youtube', 'veritasium', 'https://www.youtube.com/@veritasium'],
    ['https://instagram.com/nasa?igsh=1', 'instagram', 'nasa', 'https://www.instagram.com/nasa/'],
    ['https://www.facebook.com/TEDEducation/', 'facebook', 'TEDEducation', 'https://www.facebook.com/TEDEducation'],
  ])('reads a creator from %s', (input, platform, handle, url) => {
    expect(parseLink(input)).toMatchObject({ kind: 'creator', platform, handle, url });
  });

  it('keeps the channel id of a /channel/ link', () => {
    const id = 'UCHnyfMqiRRG1u-2MsSQLbXA';
    expect(parseLink(`https://www.youtube.com/channel/${id}`)).toMatchObject({ kind: 'creator', channelId: id });
  });

  it('learns the creator from an Instagram reel link that names them', () => {
    expect(parseLink('https://www.instagram.com/nasa/reel/C8abcDEF12_/')).toMatchObject({ kind: 'clip', handle: 'nasa' });
  });

  it('marks a regular YouTube link as not known to be short', () => {
    expect(parseLink('https://youtu.be/dQw4w9WgXcQ')).toMatchObject({ kind: 'clip', knownShort: false });
    expect(parseLink('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toMatchObject({ knownShort: true });
  });

  it('finds the link inside shared text', () => {
    expect(parseLink('תראה את זה https://www.youtube.com/shorts/dQw4w9WgXcQ מעולה')).toMatchObject({ kind: 'clip' });
  });

  it.each([
    ['', 'no-link'],
    ['<iframe src="x"></iframe>', 'no-link'],
    ['http://www.youtube.com/shorts/dQw4w9WgXcQ', 'not-https'],
    ['https://www.youtube.com.evil.example/shorts/dQw4w9WgXcQ', 'unsupported-site'],
    ['https://user:pw@www.youtube.com/shorts/dQw4w9WgXcQ', 'unsupported-site'],
    ['https://www.tiktok.com/@x/video/1', 'unsupported-site'],
    ['https://www.youtube.com/shorts/short', 'unsupported-path'],
    ['https://www.instagram.com/explore/', 'unsupported-path'],
    ['https://www.facebook.com/groups/123', 'unsupported-path'],
  ])('rejects %s', (input, reason) => {
    expect(parseLink(input)).toEqual({ kind: 'invalid', reason });
  });
});

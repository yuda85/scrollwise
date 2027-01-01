import { Platform } from './types';

export type InvalidReason = 'no-link' | 'not-https' | 'unsupported-site' | 'unsupported-path';

export type ParsedLink =
  | { kind: 'clip'; platform: Platform; mediaId: string; url: string; handle?: string; knownShort: boolean }
  | { kind: 'creator'; platform: Platform; handle: string; url: string; channelId?: string }
  | { kind: 'invalid'; reason: InvalidReason };

const HOSTS: Record<string, Platform> = {
  'youtube.com': 'youtube',
  'www.youtube.com': 'youtube',
  'm.youtube.com': 'youtube',
  'youtu.be': 'youtube',
  'instagram.com': 'instagram',
  'www.instagram.com': 'instagram',
  'facebook.com': 'facebook',
  'www.facebook.com': 'facebook',
  'm.facebook.com': 'facebook',
  'web.facebook.com': 'facebook',
  'fb.watch': 'facebook',
};

const VIDEO_ID = /^[\w-]{11}$/;
const CHANNEL_ID = /^UC[\w-]{22}$/;
const INSTAGRAM_ID = /^[\w-]{6,}$/;
const INSTAGRAM_HANDLE = /^[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/i;
const FACEBOOK_PAGE = /^[a-z0-9.-]{3,}$/i;
const SHARE_ID = /^[\w-]{6,}$/;

const INSTAGRAM_RESERVED = new Set(['explore', 'accounts', 'stories', 'direct', 'about', 'legal', 'reels', 'reel', 'p', 'tv', 'share']);
const FACEBOOK_RESERVED = new Set([
  'groups', 'events', 'marketplace', 'watch', 'login', 'login.php', 'share', 'sharer', 'help', 'policies',
  'gaming', 'photo', 'photo.php', 'permalink.php', 'story.php', 'stories', 'hashtag', 'search', 'reel', 'reels', 'plugins',
]);

const invalid = (reason: InvalidReason): ParsedLink => ({ kind: 'invalid', reason });

/** Reads a pasted or shared link locally. Nothing is fetched. */
export function parseLink(text: string): ParsedLink {
  const match = /https?:\/\/[^\s<>"']+/i.exec(text);
  if (!match) return invalid('no-link');
  let url: URL;
  try {
    url = new URL(match[0]);
  } catch {
    return invalid('no-link');
  }
  if (url.protocol !== 'https:') return invalid('not-https');
  const platform = HOSTS[url.hostname];
  if (!platform || url.username || url.password || url.port) return invalid('unsupported-site');
  const path = url.pathname.split('/').filter(Boolean);
  const parsed = { youtube, instagram, facebook }[platform](url, path);
  return parsed ?? invalid('unsupported-path');
}

function youtube(url: URL, path: string[]): ParsedLink | null {
  const clip = (id: string | null | undefined, knownShort: boolean): ParsedLink | null =>
    id && VIDEO_ID.test(id)
      ? {
          kind: 'clip',
          platform: 'youtube',
          mediaId: id,
          url: knownShort ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
          knownShort,
        }
      : null;
  const creator = (handle: string, suffix: string, channelId?: string): ParsedLink => ({
    kind: 'creator',
    platform: 'youtube',
    handle,
    url: `https://www.youtube.com/${suffix}`,
    ...(channelId ? { channelId } : {}),
  });

  if (url.hostname === 'youtu.be') return clip(path[0], false);
  const [first, second] = path;
  if (first === 'shorts') return clip(second, true);
  if (first === 'watch') return clip(url.searchParams.get('v'), false);
  if (first?.startsWith('@') && first.length > 3) {
    const handle = decodeURIComponent(first.slice(1));
    return creator(handle, `@${handle}`);
  }
  if (first === 'channel' && CHANNEL_ID.test(second ?? '')) return creator(second, `channel/${second}`, second);
  return null;
}

function instagram(_url: URL, path: string[]): ParsedLink | null {
  const clip = (id: string | undefined, kind: string, handle?: string): ParsedLink | null =>
    id && INSTAGRAM_ID.test(id)
      ? {
          kind: 'clip',
          platform: 'instagram',
          mediaId: id,
          url: `https://www.instagram.com/${kind}/${id}/`,
          knownShort: kind === 'reel',
          ...(handle ? { handle } : {}),
        }
      : null;

  const [first, second, third] = path;
  if (first === 'reel' || first === 'reels') return clip(second, 'reel');
  if (first === 'p') return clip(second, 'p');
  if (first === 'share' && second === 'reel') return clip(third, 'share/reel');
  if (!first || INSTAGRAM_RESERVED.has(first) || !INSTAGRAM_HANDLE.test(first)) return null;
  if (second === 'reel' || second === 'p') return clip(third, second, first);
  return { kind: 'creator', platform: 'instagram', handle: first, url: `https://www.instagram.com/${first}/` };
}

function facebook(url: URL, path: string[]): ParsedLink | null {
  const clip = (mediaId: string, target: string, knownShort: boolean, handle?: string): ParsedLink => ({
    kind: 'clip',
    platform: 'facebook',
    mediaId,
    url: target,
    knownShort,
    ...(handle ? { handle } : {}),
  });
  const digits = (value: string | null | undefined): value is string => !!value && /^\d{6,}$/.test(value);

  const [first, second, third] = path;
  if (url.hostname === 'fb.watch') {
    return first && SHARE_ID.test(first) ? clip(`watch-${first}`, `https://fb.watch/${first}/`, false) : null;
  }
  if (first === 'reel') return digits(second) ? clip(second, `https://www.facebook.com/reel/${second}`, true) : null;
  if (first === 'share') {
    const reel = second === 'r';
    return (reel || second === 'v') && SHARE_ID.test(third ?? '')
      ? clip(`share-${third}`, `https://www.facebook.com/share/${second}/${third}/`, reel)
      : null;
  }
  if (first === 'watch') {
    const id = url.searchParams.get('v');
    return digits(id) ? clip(id, `https://www.facebook.com/watch/?v=${id}`, false) : null;
  }
  if (first === 'profile.php') {
    const id = url.searchParams.get('id');
    return digits(id)
      ? { kind: 'creator', platform: 'facebook', handle: id, url: `https://www.facebook.com/profile.php?id=${id}` }
      : null;
  }
  if (!first || FACEBOOK_RESERVED.has(first) || !FACEBOOK_PAGE.test(first)) return null;
  if (second === 'videos') {
    const id = path.slice(2).find(digits);
    return id ? clip(id, `https://www.facebook.com/${first}/videos/${id}/`, false, first) : null;
  }
  return { kind: 'creator', platform: 'facebook', handle: first, url: `https://www.facebook.com/${first}` };
}

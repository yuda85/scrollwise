import { parseLink } from './links';
import { AppData, Clip, Creator, Feedback, Platform, Prefs, Review, ShelfBook, TOPICS, Topic } from './types';

const VERSION = 1;
const FEEDBACK: Feedback[] = ['learned', 'knew', 'useful', 'deeper', 'irrelevant', 'unreliable'];
const STATES: Creator['state'][] = ['active', 'paused', 'suggested', 'dismissed'];

export const DEFAULT_PREFS: Prefs = {
  lang: 'he',
  videoLang: 'all',
  theme: 'dark',
  textOnly: false,
  blockedTopics: [],
  topicWeights: {},
  sound: true,
};

export type BackupResult =
  | { ok: true; data: AppData; skipped: number }
  | { ok: false; reason: 'unreadable' | 'not-scrollwise' | 'newer-version' };

export function writeBackup(data: AppData, now: Date): string {
  return JSON.stringify({ app: 'scrollwise', version: VERSION, exportedAt: now.toISOString(), data }, null, 2);
}

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const topicsOf = (v: unknown): Topic[] => (Array.isArray(v) ? TOPICS.filter((t) => v.includes(t)) : []);

/** Reads an exported file. Anything that does not fit the schema is left out and counted. */
export function readBackup(text: string): BackupResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (!isRecord(file) || file['app'] !== 'scrollwise' || !isRecord(file['data'])) return { ok: false, reason: 'not-scrollwise' };
  if (typeof file['version'] !== 'number' || file['version'] > VERSION) return { ok: false, reason: 'newer-version' };

  const raw = file['data'];
  let skipped = 0;
  const list = <T>(value: unknown, read: (v: unknown) => T | null): T[] =>
    (Array.isArray(value) ? value : []).flatMap((v) => {
      const entry = read(v);
      if (entry === null) skipped++;
      return entry === null ? [] : [entry];
    });
  const map = <T>(value: unknown, read: (v: unknown) => T | null): Record<string, T> =>
    Object.fromEntries(
      list(Object.entries(isRecord(value) ? value : {}), (pair) => {
        const [key, v] = pair as [string, unknown];
        const entry = read(v);
        return entry === null || key === '__proto__' ? null : ([key, entry] as const);
      }),
    );
  const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  return {
    ok: true,
    data: {
      creators: list(raw['creators'], readCreator),
      clips: list(raw['clips'], readClip),
      saved: map(raw['saved'], time),
      shelf: list(raw['shelf'], readBook),
      feedback: map(raw['feedback'], (v) => FEEDBACK.find((f) => f === v) ?? null),
      seen: map(raw['seen'], time),
      reviews: map(raw['reviews'], readReview),
      prefs: readPrefs(raw['prefs']),
    },
    skipped,
  };
}

function readCreator(v: unknown): Creator | null {
  if (!isRecord(v) || !isText(v['id']) || !isText(v['name']) || !isText(v['url'])) return null;
  const link = parseLink(v['url']);
  const state = STATES.find((s) => s === v['state']);
  if (link.kind !== 'creator' || link.platform !== v['platform'] || !state) return null;
  const channelId = isText(v['channelId']) && /^UC[\w-]{22}$/.test(v['channelId']) ? v['channelId'] : link.channelId;
  return {
    id: v['id'],
    platform: link.platform,
    handle: link.handle,
    name: v['name'],
    url: link.url,
    topics: topicsOf(v['topics']),
    language: v['language'] === 'he' ? 'he' : 'en',
    state,
    origin: v['origin'] === 'preset' ? 'preset' : 'link',
    ...(isText(v['about']) ? { about: v['about'] } : {}),
    ...(channelId ? { channelId } : {}),
  };
}

function readClip(v: unknown): Clip | null {
  if (!isRecord(v) || !isText(v['url'])) return null;
  const link = parseLink(v['url']);
  if (link.kind !== 'clip') return null;
  return {
    id: clipId(link.platform, link.mediaId),
    platform: link.platform,
    mediaId: link.mediaId,
    url: link.url,
    topics: topicsOf(v['topics']),
    ...(isText(v['title']) ? { title: v['title'] } : {}),
    ...(isText(v['creatorId']) ? { creatorId: v['creatorId'] } : {}),
  };
}

function readBook(v: unknown): ShelfBook | null {
  if (!isRecord(v) || !isText(v['id']) || !isText(v['title'])) return null;
  const state = (['want', 'reading', 'read'] as const).find((s) => s === v['state']) ?? 'want';
  return { id: v['id'], title: v['title'], author: isText(v['author']) ? v['author'] : '', state };
}

function readReview(v: unknown): Review | null {
  if (!isRecord(v) || !isText(v['cardId']) || !Number.isInteger(v['step']) || !isText(v['due'])) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v['due'])) return null;
  return { cardId: v['cardId'], step: Math.max(0, v['step'] as number), due: v['due'] };
}

function readPrefs(v: unknown): Prefs {
  if (!isRecord(v)) return DEFAULT_PREFS;
  const weights = isRecord(v['topicWeights']) ? v['topicWeights'] : {};
  return {
    lang: v['lang'] === 'en' ? 'en' : 'he',
    videoLang: v['videoLang'] === 'he' ? 'he' : 'all',
    theme: v['theme'] === 'light' ? 'light' : 'dark',
    textOnly: v['textOnly'] === true,
    blockedTopics: topicsOf(v['blockedTopics']),
    topicWeights: Object.fromEntries(
      TOPICS.flatMap((t) => {
        const w = weights[t];
        return typeof w === 'number' && w >= 0 && w <= 2 ? [[t, w]] : [];
      }),
    ),
    sound: v['sound'] !== false,
  };
}

export const clipId = (platform: Platform, mediaId: string) => `${platform}:${mediaId}`;

const byId = <T extends { id: string }>(current: T[], incoming: T[]): T[] => [
  ...current,
  ...incoming.filter((item) => !current.some((c) => c.id === item.id)),
];

/** Adds what the file has and the device does not. Settings and existing entries on the device win. */
export function mergeBackup(current: AppData, incoming: AppData): AppData {
  const seen = { ...incoming.seen, ...current.seen };
  for (const [id, at] of Object.entries(incoming.seen)) seen[id] = Math.max(at, seen[id]);
  return {
    creators: byId(current.creators, incoming.creators),
    clips: byId(current.clips, incoming.clips),
    saved: { ...incoming.saved, ...current.saved },
    shelf: byId(current.shelf, incoming.shelf),
    feedback: { ...incoming.feedback, ...current.feedback },
    seen,
    reviews: { ...incoming.reviews, ...current.reviews },
    prefs: current.prefs,
  };
}

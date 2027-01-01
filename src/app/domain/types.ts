export const TOPICS = [
  'psychology',
  'habits',
  'leadership',
  'entrepreneurship',
  'engineering',
  'ai',
  'science',
  'philosophy',
  'books',
] as const;
export type Topic = (typeof TOPICS)[number];

export type Platform = 'youtube' | 'instagram' | 'facebook';
export type CardKind = 'idea' | 'research' | 'practical' | 'book';

export interface Card {
  id: string;
  kind: CardKind;
  topics: Topic[];
  question: string;
  body: string;
  application: string;
  source: { title: string; author: string; url: string };
  recall: { question: string; answer: string };
  /** `source-checked`: the cited page supports the claim. `approved`: the owner also read the Hebrew. */
  status: 'source-checked' | 'approved';
  book?: { title: string; author: string };
}

export interface Creator {
  id: string;
  platform: Platform;
  handle: string;
  name: string;
  url: string;
  topics: Topic[];
  /** `en` stands for any language other than Hebrew. */
  language: 'he' | 'en';
  about?: string;
  /** The creator's YouTube channel, also when they were added from Instagram or Facebook. Its Shorts fill the feed. */
  channelId?: string;
  state: 'active' | 'paused' | 'suggested' | 'dismissed';
  origin: 'preset' | 'link';
}

export interface Clip {
  /** `platform:mediaId`, so the same item can never be stored twice. */
  id: string;
  platform: Platform;
  mediaId: string;
  url: string;
  title?: string;
  creatorId?: string;
  topics: Topic[];
}

export type Feedback = 'learned' | 'knew' | 'useful' | 'deeper' | 'irrelevant' | 'unreliable';

export interface Review {
  cardId: string;
  /** Number of successful recalls in a row. */
  step: number;
  /** Local calendar day, YYYY-MM-DD. */
  due: string;
}

export interface Prefs {
  /** Language of the interface. */
  lang: 'he' | 'en';
  /** Whose videos to show: creators who speak Hebrew, or everyone. */
  videoLang: 'he' | 'all';
  theme: 'dark' | 'light';
  textOnly: boolean;
  blockedTopics: Topic[];
  /** 0 to 2, 1 is neutral. */
  topicWeights: Partial<Record<Topic, number>>;
  /** Whether videos should start with sound when the browser allows it. */
  sound: boolean;
}

export interface ShelfBook {
  id: string;
  title: string;
  author: string;
  state: 'want' | 'reading' | 'read';
}

/** Everything the app keeps on this device. Timestamps are epoch milliseconds. */
export interface AppData {
  creators: Creator[];
  clips: Clip[];
  saved: Record<string, number>;
  shelf: ShelfBook[];
  feedback: Record<string, Feedback>;
  seen: Record<string, number>;
  reviews: Record<string, Review>;
  prefs: Prefs;
}

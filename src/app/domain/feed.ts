import { Card, Clip, Creator, Feedback, Prefs, Topic } from './types';

export interface FeedInput {
  cards: Card[];
  clips: Clip[];
  creators: Creator[];
  /** Item id to the time it was last shown. */
  seen: Record<string, number>;
  feedback: Record<string, Feedback>;
  blockedTopics: Topic[];
  topicWeights: Partial<Record<Topic, number>>;
  /** Reading mode: cards instead of videos. Used without a connection, or when the reader asks for it. */
  textOnly: boolean;
}

export type Reason = 'new' | 'liked-topic' | 'creator' | 'repeat';

export interface FeedItem {
  /** Unique per position, so a repeat is a new item on screen. */
  key: string;
  kind: 'card' | 'clip';
  /** Id of the card or clip. */
  ref: string;
  creatorId?: string;
  /** Card shown in the side panel of a video. */
  ideaId?: string;
  topics: Topic[];
  repeat: boolean;
  reason: Reason;
}

const CREATOR_WINDOW = 15;
const CREATOR_LIMIT = 2;
/** Lowers a creator's turn each time they appear, so one with many videos cannot crowd out the rest. */
const TURN_COST = 1.5;
const LIKED: Partial<Record<Feedback, number>> = { learned: 1, useful: 1, deeper: 1, irrelevant: -1 };
const HIDDEN: Feedback[] = ['irrelevant', 'unreliable'];

interface Candidate {
  kind: FeedItem['kind'];
  ref: string;
  creatorId?: string;
  topics: Topic[];
  score: number;
  lastShown?: number;
}

/** Creators whose videos the reader wants: everyone, or only those who speak Hebrew. */
export const inLanguage = (creators: Creator[], videoLang: Prefs['videoLang']): Creator[] =>
  videoLang === 'all' ? creators : creators.filter((c) => c.language === 'he');

/** Points each topic earned from earlier feedback, capped so one topic cannot take over. */
export function topicScores(
  items: { id: string; topics: Topic[] }[],
  feedback: Record<string, Feedback>,
): Partial<Record<Topic, number>> {
  const scores: Partial<Record<Topic, number>> = {};
  for (const item of items) {
    const points = LIKED[feedback[item.id]] ?? 0;
    if (!points) continue;
    for (const topic of item.topics) scores[topic] = Math.max(-2, Math.min(3, (scores[topic] ?? 0) + points));
  }
  return scores;
}

/**
 * An endless feed of videos, or of cards in reading mode. New items come first; when they
 * run out, earlier ones return, least recently shown first and marked as repeats.
 * Items already handed out never move.
 */
export class Feed {
  private readonly candidates = new Map<string, Candidate>();
  private readonly creators: Map<string, Creator>;
  private readonly liked: Partial<Record<Topic, number>>;
  private readonly emitted: FeedItem[] = [];
  private readonly turns = new Map<string, number>();
  private readonly ideas: Card[];
  private readonly ideaUses = new Map<string, number>();

  constructor(
    private readonly input: FeedInput,
    private readonly random: () => number = Math.random,
  ) {
    this.creators = new Map(input.creators.map((c) => [c.id, c]));
    this.liked = topicScores([...input.cards, ...input.clips, ...input.creators], input.feedback);
    this.ideas = input.cards.filter((c) => this.wanted(c));
    if (input.textOnly) for (const card of this.ideas) this.offer({ kind: 'card', ref: card.id, topics: card.topics });
    else this.addClips(input.clips);
  }

  addClips(clips: Clip[]): void {
    if (this.input.textOnly) return;
    for (const clip of clips) {
      if (!this.wanted(clip) || (clip.creatorId && this.creators.get(clip.creatorId)?.state !== 'active')) continue;
      this.offer({ kind: 'clip', ref: clip.id, creatorId: clip.creatorId, topics: clip.topics });
    }
  }

  /** Takes an item, or everything from a creator, out of the rest of this feed. */
  remove(id: string): void {
    this.creators.delete(id);
    for (const [key, c] of this.candidates) if (c.ref === id || c.creatorId === id) this.candidates.delete(key);
  }

  next(count: number): FeedItem[] {
    const batch: FeedItem[] = [];
    while (batch.length < count) {
      const spread = (c: Candidate) => this.creatorAllowed(c);
      const apart = (c: Candidate) => !c.creatorId || c.creatorId !== this.emitted.at(-1)?.creatorId;
      // With too few creators to keep them spread out, at least never show one twice in a row.
      const candidate =
        this.pickNew(spread) ?? this.pickRepeat(spread) ?? this.pickNew(apart) ?? this.pickRepeat(apart) ?? this.pickNew() ?? this.pickRepeat();
      if (!candidate) break;
      batch.push(this.emit(candidate));
    }
    return batch;
  }

  private wanted(item: { id: string; topics: Topic[] }): boolean {
    return !HIDDEN.includes(this.input.feedback[item.id]) && !item.topics.some((t) => this.input.blockedTopics.includes(t));
  }

  private offer(candidate: Omit<Candidate, 'score'>): void {
    if (this.candidates.has(candidate.ref)) return;
    const { topicWeights, seen } = this.input;
    const score =
      Math.max(0, ...candidate.topics.map((t) => (topicWeights[t] ?? 1) * 2 + (this.liked[t] ?? 0))) + this.random();
    this.candidates.set(candidate.ref, { ...candidate, score, lastShown: seen[candidate.ref] });
  }

  private pickNew(allowed: (c: Candidate) => boolean = () => true): Candidate | undefined {
    const rank = (c: Candidate) => c.score - TURN_COST * (this.turns.get(c.creatorId ?? '') ?? 0);
    let best: Candidate | undefined;
    for (const c of this.candidates.values()) {
      if (c.lastShown === undefined && allowed(c) && (!best || rank(c) > rank(best))) best = c;
    }
    return best;
  }

  /** The item shown longest ago. The one on screen returns only when there is nothing else. */
  private pickRepeat(allowed?: (c: Candidate) => boolean): Candidate | undefined {
    const pool = [...this.candidates.values()];
    const last = this.emitted.at(-1)?.ref;
    const oldest = pool
      .filter((c) => c.ref !== last && (!allowed || allowed(c)))
      .reduce<Candidate | undefined>((a, b) => (!a || (b.lastShown ?? 0) < (a.lastShown ?? 0) ? b : a), undefined);
    return oldest ?? (allowed ? undefined : pool[0]);
  }

  private creatorAllowed(candidate: Candidate): boolean {
    if (!candidate.creatorId) return true;
    const recent = this.emitted.slice(-(CREATOR_WINDOW - 1)).map((i) => i.creatorId);
    return recent.at(-1) !== candidate.creatorId && recent.filter((id) => id === candidate.creatorId).length < CREATOR_LIMIT;
  }

  /** An idea mainly about one of the video's topics, or at least touching one: the one used least in this sitting, then the one read longest ago. */
  private ideaFor(topics: Topic[]): string | undefined {
    const order = (c: Card) => [this.ideaUses.get(c.id) ?? 0, this.input.seen[c.id] ?? 0];
    const exact = this.ideas.filter((c) => topics.includes(c.topics[0]));
    const [idea] = (exact.length ? exact : this.ideas.filter((c) => c.topics.some((t) => topics.includes(t)))).sort(
      (a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1],
    );
    if (idea) this.ideaUses.set(idea.id, (this.ideaUses.get(idea.id) ?? 0) + 1);
    return idea?.id;
  }

  private emit(candidate: Candidate): FeedItem {
    const { kind, ref, creatorId, topics } = candidate;
    const repeat = candidate.lastShown !== undefined;
    const liked = topics.some((t) => (this.liked[t] ?? 0) > 0);
    const ideaId = kind === 'clip' ? this.ideaFor(topics) : undefined;
    const item: FeedItem = {
      key: `${this.emitted.length}|${ref}`,
      kind,
      ref,
      creatorId,
      topics,
      repeat,
      reason: repeat ? 'repeat' : creatorId ? 'creator' : liked ? 'liked-topic' : 'new',
      ...(ideaId ? { ideaId } : {}),
    };
    this.emitted.push(item);
    if (creatorId) this.turns.set(creatorId, (this.turns.get(creatorId) ?? 0) + 1);
    // Later than any timestamp in `seen`, and ordered within the session.
    candidate.lastShown = Number.MAX_SAFE_INTEGER / 2 + this.emitted.length;
    return item;
  }
}

/** Suggested creators, best topic match with the ones already followed first. */
export function recommendCreators(
  creators: Creator[],
  liked: Partial<Record<Topic, number>>,
  limit: number,
): Creator[] {
  const followed = creators.filter((c) => c.state === 'active');
  const channels = new Set(followed.flatMap((c) => c.channelId ?? []));
  const share = (topic: Topic) => followed.filter((c) => c.topics.includes(topic)).length / Math.max(1, followed.length);
  const score = (c: Creator) => Math.max(0, ...c.topics.map((t) => share(t) + (liked[t] ?? 0)));
  return creators
    .filter((c) => c.state === 'suggested' && !channels.has(c.channelId ?? ''))
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

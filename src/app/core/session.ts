import { Injectable, computed, inject, signal } from '@angular/core';
import { clipId } from '../domain/backup';
import { Feed, FeedItem } from '../domain/feed';
import { Clip, Creator } from '../domain/types';
import { Store } from './store';
import { YouTube } from './youtube';

const AHEAD = 3;
/** Channels to wait for before the first video, so the opening is not all from one creator. */
const ENOUGH = 3;

/** One sitting with the feed. Survives moving between tabs, so the reader returns to the same place. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly store = inject(Store);
  private readonly youtube = inject(YouTube);
  private feed?: Feed;
  private opening?: Clip;
  private offline = false;
  private filling = false;
  private readonly listed = new Map<string, Clip>();

  readonly online = signal(navigator.onLine);
  readonly items = signal<FeedItem[]>([]);
  readonly index = signal(0);
  readonly current = computed<FeedItem | undefined>(() => this.items()[this.index()]);

  constructor() {
    for (const event of ['online', 'offline']) addEventListener(event, () => this.online.set(navigator.onLine));
  }

  start(): void {
    if (this.feed && this.offline && navigator.onLine) this.restart();
    if (this.feed) return;
    this.offline = !navigator.onLine;
    const channels = this.channels();
    const shown = new Set(this.store.shownCreators().map((c) => c.id));
    const hasVideos = channels.length > 0 || this.store.clips().some((c) => !c.creatorId || shown.has(c.creatorId));
    if (this.store.prefs().textOnly || this.offline || !hasVideos) this.begin(true);
    else void this.listVideos(channels);
  }

  /** Builds a new feed next time the reader opens it, starting with `opening` when given. */
  restart(opening?: Clip): void {
    this.opening = opening;
    this.feed = undefined;
    this.filling = false;
    this.items.set([]);
    this.index.set(0);
  }

  /** Takes an item or a creator out of everything the reader has not reached yet. */
  drop(id: string): void {
    this.feed?.remove(id);
    this.items.update((list) => list.filter((item, i) => i <= this.index() || (item.ref !== id && item.creatorId !== id)));
    this.fill();
  }

  /** Replaces a video that cannot be played with the next one. */
  skip(): void {
    const item = this.current();
    if (!item) return;
    this.feed?.remove(item.ref);
    this.items.update((list) => list.filter((other, i) => i < this.index() || other.ref !== item.ref));
    this.fill();
    this.visit(this.index());
  }

  visit(index: number): void {
    const item = this.items()[index];
    if (!item) return;
    this.index.set(index);
    this.store.markSeen(item.ref);
    this.fill();
  }

  clip(id: string): Clip | undefined {
    return this.store.clips().find((c) => c.id === id) ?? this.listed.get(id);
  }

  private begin(textOnly: boolean): void {
    const opening = textOnly ? undefined : this.opening;
    this.opening = undefined;
    if (opening) this.store.markSeen(opening.id);
    const creators = this.store.shownCreators();
    const { clips, seen, feedback, prefs } = this.store.snapshot();
    const { blockedTopics, topicWeights } = prefs;
    this.feed = new Feed({ cards: this.store.cards, clips, creators, seen, feedback, textOnly, blockedTopics, topicWeights });
    if (opening) {
      const { id, creatorId, topics } = opening;
      this.items.set([{ key: 'added', kind: 'clip', ref: id, creatorId, topics, repeat: false, reason: 'creator' }]);
      this.index.set(0);
    }
    if (textOnly) this.open();
  }

  /** Starts handing out items. */
  private open(): void {
    if (this.filling) return;
    this.filling = true;
    this.fill();
    this.visit(this.index());
  }

  private fill(): void {
    if (!this.feed || !this.filling) return;
    const missing = this.index() + 1 + AHEAD - this.items().length;
    const added = missing > 0 ? this.feed.next(missing) : [];
    if (added.length) this.items.update((list) => [...list, ...added]);
  }

  /** One creator per channel, since the same person may be followed on several platforms. */
  private channels(): Creator[] {
    const active = this.store.shownCreators().filter((c) => c.state === 'active' && c.channelId);
    return [...new Map(active.map((c) => [c.channelId, c] as const).reverse()).values()];
  }

  /** Reads channel lists a few at a time, in random order, and feeds them in as they arrive. */
  private async listVideos(creators: Creator[]): Promise<void> {
    this.begin(false);
    const feed = this.feed;
    const queue = creators.map((c) => ({ c, order: Math.random() })).sort((a, b) => a.order - b.order);
    let ready = 0;
    const worker = async () => {
      for (let next = queue.shift(); next && this.feed === feed; next = queue.shift()) {
        const creator = next.c;
        const clips = (await this.youtube.shorts(creator.channelId!)).map(
          (id): Clip => ({
            id: clipId('youtube', id),
            platform: 'youtube',
            mediaId: id,
            url: `https://www.youtube.com/shorts/${id}`,
            creatorId: creator.id,
            topics: creator.topics,
          }),
        );
        if (this.feed !== feed) return;
        for (const clip of clips) this.listed.set(clip.id, clip);
        feed?.addClips(clips);
        if (clips.length && ++ready === ENOUGH) this.open();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (this.feed !== feed) return;
    this.open();
    if (!this.items().length) {
      // Nothing could be loaded: give the reader something to read instead of an empty screen.
      this.restart();
      this.begin(true);
    }
  }
}

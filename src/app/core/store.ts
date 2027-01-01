import { Injectable, computed, signal } from '@angular/core';
import { CARDS } from '../content/cards';
import { PRESET_CREATORS } from '../content/presets';
import { DEFAULT_PREFS, mergeBackup } from '../domain/backup';
import { inLanguage, topicScores } from '../domain/feed';
import { dueReviews, localDay, scheduleReview } from '../domain/review';
import { AppData, Card, Clip, Creator, Feedback, Prefs, ShelfBook } from '../domain/types';
import { readAll, write } from './db';

const EMPTY: AppData = {
  creators: PRESET_CREATORS,
  clips: [],
  saved: {},
  shelf: [],
  feedback: {},
  seen: {},
  reviews: {},
  prefs: DEFAULT_PREFS,
};
const KEYS = Object.keys(EMPTY) as (keyof AppData)[];
/** Feedback that says the idea is worth meeting again. */
const WORTH_REVIEWING: Feedback[] = ['learned', 'useful', 'deeper'];

/** All app state. Lives in signals, and every change is written to IndexedDB. */
@Injectable({ providedIn: 'root' })
export class Store {
  private readonly data = signal<AppData>(EMPTY);

  readonly cards = CARDS;
  private readonly cardIndex = new Map(CARDS.map((c) => [c.id, c]));

  readonly snapshot = this.data.asReadonly();
  readonly prefs = computed(() => this.data().prefs);
  readonly creators = computed(() => this.data().creators);
  /** Creators in the language the reader chose for videos. */
  readonly shownCreators = computed(() => inLanguage(this.creators(), this.prefs().videoLang));
  readonly clips = computed(() => this.data().clips);
  readonly saved = computed(() => this.data().saved);
  readonly shelf = computed(() => this.data().shelf);
  readonly feedback = computed(() => this.data().feedback);
  readonly liked = computed(() => topicScores([...this.cards, ...this.clips(), ...this.creators()], this.feedback()));
  /** False when the browser refused to store data, for example in some private windows. */
  readonly persistent = signal(true);
  /** Optional, kept on this device only and never exported. */
  readonly youtubeKey = signal('');

  async load(): Promise<void> {
    try {
      const stored = await readAll();
      const known = Object.fromEntries(KEYS.filter((k) => k in stored).map((k) => [k, stored[k]])) as Partial<AppData>;
      const creators = known.creators ?? [];
      const ids = new Set(creators.map((c) => c.id));
      const channels = new Map(PRESET_CREATORS.map((c) => [c.id, c.channelId]));
      this.data.set({
        ...EMPTY,
        ...known,
        prefs: { ...DEFAULT_PREFS, ...known.prefs },
        // Creators stored by an earlier version may lack a channel that is known by now.
        creators: [...creators.map((c) => ({ ...c, channelId: c.channelId ?? channels.get(c.id) })), ...PRESET_CREATORS.filter((c) => !ids.has(c.id))],
      });
      this.youtubeKey.set(typeof stored['youtubeKey'] === 'string' ? stored['youtubeKey'] : '');
    } catch {
      this.persistent.set(false);
    }
  }

  card(id: string): Card | undefined {
    return this.cardIndex.get(id);
  }

  creator(id: string | undefined): Creator | undefined {
    return this.creators().find((c) => c.id === id);
  }

  today(): string {
    return localDay(new Date());
  }

  due(limit = 5) {
    return dueReviews(
      Object.values(this.data().reviews).filter((r) => this.cardIndex.has(r.cardId)),
      this.today(),
      limit,
    );
  }

  setPrefs(change: Partial<Prefs>): void {
    this.patch('prefs', (p) => ({ ...p, ...change }));
  }

  setYoutubeKey(key: string): void {
    this.youtubeKey.set(key);
    this.persist('youtubeKey', key);
  }

  markSeen(id: string): void {
    this.patch('seen', (s) => ({ ...s, [id]: Date.now() }));
  }

  toggleSaved(id: string): void {
    const saving = !(id in this.saved());
    this.patch('saved', ({ [id]: previous, ...rest }) => (saving ? { ...rest, [id]: Date.now() } : rest));
    if (saving) this.startReviewing(id);
  }

  setFeedback(id: string, value: Feedback): void {
    const same = this.feedback()[id] === value;
    this.patch('feedback', ({ [id]: previous, ...rest }) => (same ? rest : { ...rest, [id]: value }));
    if (!same && WORTH_REVIEWING.includes(value)) this.startReviewing(id);
  }

  answerReview(cardId: string, remembered: boolean): void {
    const today = this.today();
    this.patch('reviews', (r) => ({
      ...r,
      [cardId]: scheduleReview(r[cardId] ?? { cardId, step: 0, due: today }, remembered, today),
    }));
  }

  /** First question comes tomorrow. */
  private startReviewing(id: string): void {
    if (!this.cardIndex.has(id) || this.data().reviews[id]) return;
    this.patch('reviews', (r) => ({ ...r, [id]: scheduleReview({ cardId: id, step: 0, due: '' }, false, this.today()) }));
  }

  putCreator(creator: Creator): void {
    this.patch('creators', (list) =>
      list.some((c) => c.id === creator.id) ? list.map((c) => (c.id === creator.id ? creator : c)) : [creator, ...list],
    );
  }

  /** Pausing and resuming also covers the same channel followed through another platform. */
  setCreatorState(id: string, state: Creator['state']): void {
    const channel = this.creator(id)?.channelId;
    const swap = { paused: 'active', active: 'paused' }[state as string];
    const applies = (c: Creator) => c.id === id || (!!channel && c.channelId === channel && c.state === swap);
    this.patch('creators', (list) => list.map((c) => (applies(c) ? { ...c, state } : c)));
  }

  putClip(clip: Clip): void {
    this.patch('clips', (list) => [clip, ...list.filter((c) => c.id !== clip.id)]);
  }

  addBook(book: Omit<ShelfBook, 'id' | 'state'>): void {
    const id = `${book.title}|${book.author}`.toLowerCase();
    if (this.shelf().some((b) => b.id === id)) return;
    this.patch('shelf', (list) => [{ ...book, id, state: 'want' }, ...list]);
  }

  setBook(id: string, state: ShelfBook['state'] | null): void {
    this.patch('shelf', (list) =>
      state ? list.map((b) => (b.id === id ? { ...b, state } : b)) : list.filter((b) => b.id !== id),
    );
  }

  resetPersonalization(): void {
    this.patch('feedback', () => ({}));
    this.patch('seen', () => ({}));
    this.setPrefs({ blockedTopics: [], topicWeights: {} });
  }

  merge(incoming: AppData): void {
    const merged = mergeBackup(this.data(), incoming);
    this.data.set(merged);
    for (const key of KEYS) this.persist(key, merged[key]);
  }

  private patch<K extends keyof AppData>(key: K, change: (value: AppData[K]) => AppData[K]): void {
    const next = change(this.data()[key]);
    this.data.update((d) => ({ ...d, [key]: next }));
    this.persist(key, next);
  }

  private persist(key: string, value: unknown): void {
    write(key, value).catch(() => this.persistent.set(false));
  }
}

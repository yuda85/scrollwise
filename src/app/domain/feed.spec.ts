import { describe, expect, it } from 'vitest';
import { Feed, FeedInput, inLanguage, recommendCreators } from './feed';
import { Card, Clip, Creator } from './types';

const card = (id: string, over: Partial<Card> = {}): Card => ({
  id, kind: 'idea', topics: ['science'], question: id, body: '', application: '',
  source: { title: '', author: '', url: 'https://example.org' }, recall: { question: '', answer: '' },
  status: 'approved', ...over,
});
const creator = (id: string, over: Partial<Creator> = {}): Creator => ({
  id, platform: 'youtube', handle: id, name: id, url: '', topics: ['science'], language: 'en',
  state: 'active', origin: 'preset', ...over,
});
const clip = (creatorId: string, n: number): Clip => ({
  id: `youtube:${creatorId}-${n}`, platform: 'youtube', mediaId: `${creatorId}-${n}`, url: '', creatorId, topics: ['science'],
});
const input = (over: Partial<FeedInput> = {}): FeedInput => ({
  cards: [], clips: [], creators: [], seen: {}, feedback: {}, blockedTopics: [], topicWeights: {}, textOnly: false, ...over,
});
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const rng = () => 0.5;

describe('Feed', () => {
  it('keeps going past the end of the inventory and says so', () => {
    const feed = new Feed(input({ cards: range(4).map((i) => card(`c${i}`)), textOnly: true }), rng);
    const items = feed.next(200);
    expect(items).toHaveLength(200);
    expect(items.slice(0, 4).every((i) => !i.repeat)).toBe(true);
    expect(items.slice(4).every((i) => i.repeat)).toBe(true);
    expect(items.every((item, i) => i === 0 || item.ref !== items[i - 1].ref)).toBe(true);
    expect(new Set(items.map((i) => i.key)).size).toBe(200);
  });

  it('is empty only when there is nothing at all to show', () => {
    expect(new Feed(input(), rng).next(5)).toEqual([]);
  });

  it('shows unseen items before seen ones', () => {
    const feed = new Feed(input({ cards: [card('old'), card('new')], seen: { old: 1 }, textOnly: true }), rng);
    expect(feed.next(2).map((i) => i.ref)).toEqual(['new', 'old']);
  });

  it('never shows one creator twice in a row, or more than twice in 15 items', () => {
    const creators = range(9).map((i) => creator(`k${i}`));
    const clips = creators.flatMap((k) => range(20).map((n) => clip(k.id, n)));
    const items = new Feed(input({ creators, clips }), rng).next(60);
    const ids = items.map((i) => i.creatorId);
    ids.forEach((id, i) => {
      if (!id) return;
      expect(ids[i - 1]).not.toBe(id);
      expect(ids.slice(Math.max(0, i - 14), i + 1).filter((x) => x === id).length).toBeLessThanOrEqual(2);
    });
  });

  it('leaves out videos of paused and unapproved creators, and blocked topics', () => {
    const feed = new Feed(input({
      creators: [creator('ok'), creator('p', { state: 'paused' }), creator('s', { state: 'suggested' })],
      clips: [clip('ok', 1), clip('p', 1), clip('s', 1), { ...clip('ok', 2), topics: ['ai'] }], blockedTopics: ['ai'],
    }), rng);
    expect(new Set(feed.next(10).map((i) => i.ref))).toEqual(new Set([clip('ok', 1).id]));
  });

  it('leaves out blocked topics and reported items when reading', () => {
    const feed = new Feed(input({
      cards: [card('ok'), card('blocked', { topics: ['ai'] }), card('reported')],
      textOnly: true,
      blockedTopics: ['ai'], feedback: { reported: 'unreliable' },
    }), rng);
    expect(new Set(feed.next(10).map((i) => i.ref))).toEqual(new Set(['ok']));
  });

  it('shows no video in text-only mode', () => {
    const feed = new Feed(input({ cards: [card('a')], creators: [creator('k')], clips: [clip('k', 1)], textOnly: true }), rng);
    expect(feed.next(5).every((i) => i.kind === 'card')).toBe(true);
  });

  it('accepts new clips mid-session without repeating what was shown', () => {
    const feed = new Feed(input({ creators: [creator('k')], clips: [clip('k', 0)] }), rng);
    feed.next(1);
    feed.addClips([clip('k', 1), clip('k', 1)]);
    expect(feed.next(3).filter((i) => i.ref === clip('k', 1).id && !i.repeat)).toHaveLength(1);
  });

  it('prefers topics the reader marked useful last time', () => {
    const cards = [card('past', { topics: ['ai'] }), card('sci'), card('ai', { topics: ['ai'] })];
    const feed = new Feed(input({ cards, seen: { past: 1 }, feedback: { past: 'useful' }, textOnly: true }), rng);
    expect(feed.next(1)[0].ref).toBe('ai');
  });

  it('is nothing but videos, one after another', () => {
    const creators = range(6).map((i) => creator(`k${i}`));
    const clips = creators.flatMap((k) => range(5).map((n) => clip(k.id, n)));
    const items = new Feed(input({ cards: range(9).map((i) => card(`c${i}`)), creators, clips }), rng).next(40);
    expect(items.every((i) => i.kind === 'clip')).toBe(true);
  });

  it('puts an idea on the same topic beside each video, and rotates them', () => {
    const creators = range(4).map((i) => creator(`k${i}`, { topics: ['ai'] }));
    const clips = creators.flatMap((k) => range(3).map((n) => ({ ...clip(k.id, n), topics: ['ai' as const] })));
    const cards = [card('sci'), card('read', { topics: ['ai'] }), card('new', { topics: ['ai'] }), card('bad', { topics: ['ai'] })];
    const feed = new Feed(input({ cards, creators, clips, seen: { read: 5 }, feedback: { bad: 'unreliable' } }), rng);
    expect(feed.next(4).map((i) => i.ideaId)).toEqual(['new', 'read', 'new', 'read']);
  });

  it('picks an idea that is mainly about the topic of the video, when there is one', () => {
    const cards = [card('near', { topics: ['leadership', 'ai'] }), card('exact', { topics: ['ai', 'science'] })];
    const clips = range(3).map((n) => ({ ...clip('k', n), topics: ['ai' as const] }));
    const feed = new Feed(input({ cards, creators: [creator('k')], clips }), rng);
    expect(feed.next(3).map((i) => i.ideaId)).toEqual(['exact', 'exact', 'exact']);
  });

  it('gives creators with few videos a turn next to ones with many', () => {
    const creators = range(7).map((i) => creator(`k${i}`));
    const clips = creators.flatMap((k, i) => range(i === 6 ? 2 : 200).map((n) => clip(k.id, n)));
    let n = 0;
    const random = () => (++n * 0.618) % 1;
    const feed = new Feed(input({ creators, clips }), random);
    expect(new Set(feed.next(15).map((item) => item.creatorId).filter(Boolean)).size).toBe(7);
  });

  it('drops a creator or an item the reader rejected, without waiting for the next sitting', () => {
    const creators = [creator('k0'), creator('k1')];
    const clips = creators.flatMap((k) => range(5).map((n) => clip(k.id, n)));
    const feed = new Feed(input({ creators, clips }), rng);
    feed.next(3);
    feed.remove('k0');
    feed.remove(clip('k1', 1).id);
    const later = feed.next(60);
    expect(later).toHaveLength(60);
    expect(later.filter((item) => item.creatorId === 'k0' || item.ref === clip('k1', 1).id)).toEqual([]);
  });

  it('keeps alternating when only a few creators are left, and shows all their videos before repeating', () => {
    const creators = range(3).map((i) => creator(`k${i}`));
    const clips = creators.flatMap((k) => range(20).map((n) => clip(k.id, n)));
    const items = new Feed(input({ creators, clips }), rng).next(60);
    expect(items.some((i) => i.repeat)).toBe(false);
    expect(items.filter((item, i) => i > 0 && item.creatorId === items[i - 1].creatorId)).toEqual([]);
  });
});

describe('inLanguage', () => {
  const creators = [creator('he', { language: 'he' }), creator('en')];

  it('keeps only Hebrew creators, or everyone', () => {
    expect(inLanguage(creators, 'he').map((c) => c.id)).toEqual(['he']);
    expect(inLanguage(creators, 'all')).toEqual(creators);
  });

  it('leaves the videos of everyone else out of the feed', () => {
    const clips = [clip('he', 1), clip('en', 1)];
    const feed = new Feed(input({ creators: inLanguage(creators, 'he'), clips }), rng);
    expect(new Set(feed.next(5).map((i) => i.creatorId))).toEqual(new Set(['he']));
  });
});

describe('recommendCreators', () => {
  it('suggests creators who match followed topics, and never ones already chosen or dismissed', () => {
    const creators = [
      creator('mine', { topics: ['ai'] }),
      creator('far', { topics: ['philosophy'], state: 'suggested' }),
      creator('near', { topics: ['ai'], state: 'suggested' }),
      creator('no', { topics: ['ai'], state: 'dismissed' }),
    ];
    expect(recommendCreators(creators, {}, 5).map((c) => c.id)).toEqual(['near', 'far']);
  });

  it('does not suggest a channel that is already followed under another platform', () => {
    const creators = [creator('fb', { channelId: 'UC1' }), creator('yt', { channelId: 'UC1', state: 'suggested' })];
    expect(recommendCreators(creators, {}, 5)).toEqual([]);
  });
});

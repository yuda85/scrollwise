import { describe, expect, it } from 'vitest';
import { mergeBackup, readBackup, writeBackup } from './backup';
import { AppData, Creator } from './types';

const creator: Creator = {
  id: 'youtube:veritasium', platform: 'youtube', handle: 'veritasium', name: 'Veritasium',
  url: 'https://www.youtube.com/@veritasium', topics: ['science'], language: 'en', state: 'active', origin: 'link',
};
const data = (over: Partial<AppData> = {}): AppData => ({
  creators: [], clips: [], saved: {}, shelf: [], feedback: {}, seen: {}, reviews: {},
  prefs: { lang: 'he', theme: 'dark', textOnly: false, blockedTopics: [], topicWeights: {}, sound: true, videoLang: 'he' },
  ...over,
});
const read = (value: unknown) => readBackup(JSON.stringify(value));

describe('backup', () => {
  it('reads back what it wrote', () => {
    const original = data({ creators: [creator], saved: { a: 5 }, feedback: { a: 'useful' }, seen: { a: 4 },
      reviews: { a: { cardId: 'a', step: 1, due: '2027-01-02' } } });
    const result = readBackup(writeBackup(original, new Date(0)));
    expect(result).toEqual({ ok: true, data: original, skipped: 0 });
  });

  it.each([['not json', 'unreadable'], ['{"app":"other"}', 'not-scrollwise'], ['{"app":"scrollwise","version":99,"data":{}}', 'newer-version']])(
    'rejects %s', (text, reason) => expect(readBackup(text)).toEqual({ ok: false, reason }),
  );

  it('drops entries that are malformed or point outside the supported sites', () => {
    const result = read({ app: 'scrollwise', version: 1, data: {
      creators: [creator, { ...creator, id: 'x', url: 'javascript:alert(1)' }, { nope: 1 }],
      saved: { ok: 1, bad: 'soon' }, feedback: { a: 'hacked' }, reviews: { a: { cardId: 'a', step: 1, due: 'later' } },
    } });
    expect(result).toMatchObject({ ok: true, skipped: 5, data: { creators: [creator], saved: { ok: 1 }, feedback: {}, reviews: {} } });
  });

  it('shows every language when an older file does not say which', () => {
    expect(read({ app: 'scrollwise', version: 1, data: { prefs: { lang: 'he' } } })).toMatchObject({ data: { prefs: { videoLang: 'all' } } });
  });

  it('merges without losing anything already on the device', () => {
    const merged = mergeBackup(
      data({ saved: { here: 1 }, seen: { a: 9 }, creators: [{ ...creator, state: 'paused' }] }),
      data({ saved: { there: 2 }, seen: { a: 3 }, creators: [creator] }),
    );
    expect(merged.saved).toEqual({ here: 1, there: 2 });
    expect(merged.seen).toEqual({ a: 9 });
    expect(merged.creators).toEqual([{ ...creator, state: 'paused' }]);
  });
});

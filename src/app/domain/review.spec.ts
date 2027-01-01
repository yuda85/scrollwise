import { describe, expect, it } from 'vitest';
import { dueReviews, localDay, scheduleReview } from './review';

describe('review schedule', () => {
  it('spaces remembered answers 1, 3, 7 and then 21 days', () => {
    let review = { cardId: 'a', step: 0, due: '2027-01-01' };
    const dues = ['2027-01-01', '2027-01-02', '2027-01-05', '2027-01-12', '2027-02-02'].map(
      (today) => (review = scheduleReview(review, true, today)).due,
    );
    expect(dues).toEqual(['2027-01-02', '2027-01-05', '2027-01-12', '2027-02-02', '2027-02-23']);
  });

  it('brings a missed answer back tomorrow and restarts the spacing', () => {
    expect(scheduleReview({ cardId: 'a', step: 3, due: '2027-01-31' }, false, '2027-01-31')).toEqual({
      cardId: 'a', step: 0, due: '2027-02-01',
    });
  });

  it('returns at most five due questions, oldest first', () => {
    const reviews = [9, 1, 2, 3, 4, 5, 6].map((d) => ({ cardId: `c${d}`, step: 1, due: `2027-01-0${d}` }));
    expect(dueReviews(reviews, '2027-01-07').map((r) => r.cardId)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
  });

  it('uses the local calendar day', () => {
    expect(localDay(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01');
  });
});

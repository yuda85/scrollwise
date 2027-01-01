import { Review } from './types';

const GAPS = [1, 3, 7, 21];

export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return localDay(new Date(year, month - 1, date + days));
}

export function scheduleReview(review: Review, remembered: boolean, today: string): Review {
  if (!remembered) return { ...review, step: 0, due: addDays(today, 1) };
  const gap = GAPS[Math.min(review.step, GAPS.length - 1)];
  return { ...review, step: review.step + 1, due: addDays(today, gap) };
}

export function dueReviews(reviews: Review[], today: string, limit = 5): Review[] {
  return reviews
    .filter((review) => review.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, limit);
}

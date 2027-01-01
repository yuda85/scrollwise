import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { I18n } from '../core/i18n';
import { Store } from '../core/store';
import { Card, Clip, ShelfBook } from '../domain/types';
import { Icon } from '../ui/icon';
import { Recall } from '../ui/recall';

type Tab = 'saved' | 'shelf' | 'review';
const STATES: ShelfBook['state'][] = ['want', 'reading', 'read'];

@Component({
  selector: 'app-library',
  imports: [Icon, Recall],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <h1>{{ t().nav.library }}</h1>
      <div class="tabs" role="tablist">
        <button role="tab" [attr.aria-selected]="current() === 'saved'" (click)="select('saved')">{{ t().savedTab }}</button>
        <button role="tab" [attr.aria-selected]="current() === 'shelf'" (click)="select('shelf')">{{ t().shelfTab }}</button>
        <button role="tab" [attr.aria-selected]="current() === 'review'" (click)="select('review')">{{ t().reviewTab }}@if (store.due().length) { <span class="count">{{ store.due().length }}</span> }</button>
      </div>

      @switch (current()) {
        @case ('saved') {
          <input class="field" type="search" [placeholder]="t().search" [attr.aria-label]="t().search" [value]="query()" (input)="query.set($any($event.target).value)" />
          @for (card of cards(); track card.id) {
            <details class="entry">
              <summary><span class="chip">{{ t().topics[card.topics[0]] }}</span><span lang="he" dir="rtl">{{ card.question }}</span></summary>
              <div lang="he" dir="rtl"><p>{{ card.body }}</p><p><strong>{{ t().tryToday }}:</strong> {{ card.application }}</p></div>
              <a class="source" [href]="card.source.url" target="_blank" rel="noopener"><app-icon name="external" /><bdi>{{ card.source.title }}</bdi></a>
              <button class="btn" (click)="store.toggleSaved(card.id)">{{ isSaved(card.id) ? t().remove : t().save }}</button>
            </details>
          }
          @for (clip of clips(); track clip.id) {
            <div class="entry line">
              <a class="source" [href]="clip.url" target="_blank" rel="noopener"><app-icon name="play" /><bdi>{{ clip.title || store.creator(clip.creatorId)?.name || t().platforms[clip.platform] }}</bdi></a>
              <button class="btn" (click)="store.toggleSaved(clip.id)">{{ isSaved(clip.id) ? t().remove : t().save }}</button>
            </div>
          }
          @if (!cards().length && !clips().length) { <p class="empty">{{ query() ? t().noResults : t().noSaved }}</p> }
        }
        @case ('shelf') {
          @for (book of store.shelf(); track book.id) {
            <div class="entry line">
              <div><strong><bdi>{{ book.title }}</bdi></strong><p class="by"><bdi>{{ book.author }}</bdi></p></div>
              <select class="field" [attr.aria-label]="book.title" (change)="store.setBook(book.id, $any($event.target).value)">
                @for (s of states; track s) { <option [value]="s" [selected]="s === book.state">{{ t().bookStates[s] }}</option> }
              </select>
              <button class="btn" (click)="store.setBook(book.id, null)">{{ t().remove }}</button>
            </div>
          } @empty { <p class="empty">{{ t().noBooks }}</p> }
        }
        @case ('review') {
          @if (question(); as card) {
            <div class="entry"><app-recall [card]="card" [scored]="true" (answered)="store.answerReview(card.id, $event)" /></div>
          } @else { <p class="empty">{{ t().noDue }}</p> }
        }
      }
    </div>
  `,
})
export class LibraryPage {
  protected readonly t = inject(I18n).t;
  protected readonly store = inject(Store);
  private readonly router = inject(Router);
  /** Bound from the query string. */
  readonly tab = input<string>();
  protected readonly states = STATES;
  protected readonly query = signal('');
  protected readonly current = computed<Tab>(() => (this.tab() === 'shelf' || this.tab() === 'review' ? (this.tab() as Tab) : 'saved'));
  protected readonly question = computed(() => this.store.card(this.store.due()[0]?.cardId ?? ''));

  /** Saved items, newest first. A search looks through everything. */
  protected readonly cards = computed(() => {
    const q = this.query().trim().toLowerCase();
    const text = (c: Card) => `${c.question} ${c.body} ${c.application} ${c.source.title} ${c.source.author}`.toLowerCase();
    return q ? this.store.cards.filter((c) => text(c).includes(q)) : this.bySaved(this.store.cards);
  });
  protected readonly clips = computed(() => {
    const q = this.query().trim().toLowerCase();
    const text = (c: Clip) => `${c.title ?? ''} ${this.store.creator(c.creatorId)?.name ?? ''}`.toLowerCase();
    return q ? this.store.clips().filter((c) => text(c).includes(q)) : this.bySaved(this.store.clips());
  });

  protected isSaved(id: string): boolean {
    return id in this.store.saved();
  }

  protected select(tab: Tab): void {
    void this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }

  private bySaved<T extends { id: string }>(items: readonly T[]): T[] {
    const saved = this.store.saved();
    return items.filter((i) => i.id in saved).sort((a, b) => saved[b.id] - saved[a.id]);
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';
import { injectTitle } from '../core/lookup';
import { Session } from '../core/session';
import { Store } from '../core/store';
import { FeedItem } from '../domain/feed';
import { Feedback } from '../domain/types';
import { Icon } from '../ui/icon';
import { Idea } from '../ui/idea';
import { Recall } from '../ui/recall';

const FEEDBACK: Feedback[] = ['learned', 'useful', 'deeper', 'knew', 'irrelevant', 'unreliable'];

/** Side panel over the feed: everything there is to read about the current item. */
@Component({
  selector: 'app-drawer',
  imports: [Icon, Idea, Recall, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #panel class="drawer" [attr.aria-label]="t().details" (close)="closed.emit()" (click)="$event.target === panel && close()"
      (pointerdown)="from = $event.clientX" (pointerup)="swipe($event)">
      <div class="drawer-body">
        <button class="icon-btn" (click)="close()" [attr.aria-label]="t().close"><app-icon name="close" /></button>
        @if (clip(); as clip) {
          <header>
            <p class="by"><bdi>{{ creator()?.name }}</bdi></p>
            @if (title()) { <h2><bdi>{{ title() }}</bdi></h2> }
            <a class="source" [href]="clip.url" target="_blank" rel="noopener"><app-icon name="external" />{{ t().openIn }}{{ t().platforms[clip.platform] }}</a>
          </header>
        }
        @if (idea(); as card) {
          <section>
            <h3>{{ t().sameTopic }}</h3>
            <app-idea [card]="card" />
            <div class="row">
              <button class="btn" [attr.aria-pressed]="saved(card.id)" (click)="store.toggleSaved(card.id)"><app-icon name="save" [filled]="saved(card.id)" />{{ saved(card.id) ? t().saved : t().saveIdea }}</button>
              @if (card.book; as book) { <button class="btn" (click)="store.addBook(book)" [disabled]="onShelf(book.title)">{{ onShelf(book.title) ? t().onShelf : t().addBook }}</button> }
            </div>
          </section>
        } @else if (store.card(item().ref); as card) {
          <section>
            <h3>{{ t().recallQ }}</h3>
            <app-recall [card]="card" />
            @if (card.book; as book) { <button class="btn" (click)="store.addBook(book)" [disabled]="onShelf(book.title)">{{ onShelf(book.title) ? t().onShelf : t().addBook }}: <bdi>{{ book.title }}</bdi></button> }
          </section>
        }
        <section>
          <h3>{{ t().feedbackTitle }}</h3>
          <div class="chips">
            @for (f of feedback; track f) {
              <button class="chip" [class.on]="store.feedback()[item().ref] === f" [attr.aria-pressed]="store.feedback()[item().ref] === f" (click)="rated.emit(f)">{{ t().feedback[f] }}</button>
            }
          </div>
        </section>
        <section>
          <h3>{{ t().why }}</h3>
          <p>{{ t().reasons[item().reason] }}</p>
          <div class="row">
            @if (creator(); as c) { <button class="btn" (click)="paused.emit(c.id)">{{ t().pauseCreator }}</button> }
            <a class="btn" routerLink="/settings" fragment="topics">{{ t().topicsTitle }}</a>
          </div>
        </section>
      </div>
    </dialog>
  `,
})
export class Drawer {
  protected readonly t = inject(I18n).t;
  private readonly dir = inject(I18n).dir;
  protected readonly store = inject(Store);
  private readonly session = inject(Session);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  protected readonly feedback = FEEDBACK;
  protected from = 0;

  readonly item = input.required<FeedItem>();
  readonly closed = output<void>();
  readonly rated = output<Feedback>();
  readonly paused = output<string>();

  protected readonly clip = computed(() => (this.item().kind === 'clip' ? this.session.clip(this.item().ref) : undefined));
  protected readonly creator = computed(() => this.store.creator(this.item().creatorId));
  protected readonly idea = computed(() => this.store.card(this.item().ideaId ?? ''));
  protected readonly title = injectTitle(this.clip);

  open(): void {
    const idea = this.idea();
    if (idea) this.store.markSeen(idea.id);
    this.panel().nativeElement.showModal();
  }

  close(): void {
    this.panel().nativeElement.close();
  }

  /** Swiping back towards the edge it came from closes it. */
  protected swipe({ pointerType, clientX: x }: PointerEvent): void {
    if (pointerType !== 'touch') return; // A mouse drag selects text.
    const towardsEdge = this.dir() === 'rtl' ? this.from - x : x - this.from;
    if (towardsEdge > 70) this.close();
  }

  protected saved(id: string): boolean {
    return id in this.store.saved();
  }

  protected onShelf(title: string): boolean {
    return this.store.shelf().some((b) => b.title === title);
  }
}

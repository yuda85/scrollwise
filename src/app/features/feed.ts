import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { I18n } from '../core/i18n';
import { Lookup, injectTitle } from '../core/lookup';
import { ReelPlayer } from '../core/reel-player';
import { Session } from '../core/session';
import { Store } from '../core/store';
import { FeedItem } from '../domain/feed';
import { Feedback } from '../domain/types';
import { Embed } from '../ui/embed';
import { Icon } from '../ui/icon';
import { Idea } from '../ui/idea';
import { Drawer } from './drawer';

/** Pages kept in the document on each side of the current one. */
const WINDOW = 3;
/** How close to its resting place a page must be, as a share of the height, before its video starts. */
const NEARLY_THERE = 0.2;

/**
 * One screen of the feed: a video, or a card in reading mode, with a slim bar below.
 * The bar is below and not on the video because YouTube does not allow anything in front of its player.
 */
@Component({
  selector: 'app-reel',
  imports: [Embed, Icon, Idea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (clip(); as clip) {
      <div class="video">
        @if (!session.online()) {
          <p>{{ t().needsNetwork }}</p>
        } @else if (clip.platform === 'youtube') {
          <img [class.cropped]="!tall()" [src]="poster()" alt="" (error)="tall.set(false)" referrerpolicy="strict-origin-when-cross-origin" />
        } @else if (current()) {
          <app-embed [target]="clip" />
        }
      </div>
    } @else if (store.card(item().ref); as card) {
      <div class="reading"><app-idea [card]="card" /></div>
    }
    <div class="bar">
      <button class="about" (click)="details.emit()">
        <strong><bdi>{{ clip() ? creator()?.name : t().recallQ }}</bdi></strong>
        <!-- Each title runs in its own direction, so a long one is cut at its end. -->
        <span dir="auto">{{ title() }}</span>
        @if (item().repeat) { <em>{{ t().seenBefore }}</em> }
      </button>
      @if (clip()?.platform === 'youtube') {
        <button [class.call]="player.muted()" [attr.aria-pressed]="!player.muted()" (click)="player.setSound(player.muted())">
          <app-icon [name]="player.muted() ? 'muted' : 'sound'" />{{ t().sound }}
        </button>
      }
      <button [class.on]="saved()" [attr.aria-pressed]="saved()" (click)="save.emit()"><app-icon name="save" [filled]="saved()" />{{ saved() ? t().saved : t().save }}</button>
      <button (click)="details.emit()"><app-icon name="idea" />{{ clip() ? t().details : t().moreInfo }}</button>
    </div>
  `,
})
export class ReelPage {
  protected readonly t = inject(I18n).t;
  protected readonly store = inject(Store);
  protected readonly session = inject(Session);
  protected readonly player = inject(ReelPlayer);
  readonly item = input.required<FeedItem>();
  readonly current = input(false);
  readonly details = output<void>();
  readonly save = output<void>();

  /** Most Shorts have a full-height still. The rest fall back to the wide one. */
  protected readonly tall = signal(true);
  protected readonly clip = computed(() => (this.item().kind === 'clip' ? this.session.clip(this.item().ref) : undefined));
  protected readonly creator = computed(() => this.store.creator(this.item().creatorId));
  protected readonly title = injectTitle(this.clip);
  protected readonly saved = computed(() => this.item().ref in this.store.saved());
  protected readonly poster = computed(
    () => `https://i.ytimg.com/vi/${this.clip()?.mediaId}/${this.tall() ? 'oardefault' : 'hqdefault'}.jpg`,
  );
}

@Component({
  selector: 'app-feed',
  host: {
    '(document:keydown)': 'onKey($event)',
    '(document:visibilitychange)': 'holdPlayer()',
    '(window:blur)': 'keepKeyboard()',
  },
  imports: [Drawer, ReelPage],
  providers: [ReelPlayer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="visually-hidden">{{ t().nav.feed }}</h1>
    <div class="feed" #scroller tabindex="0" role="feed" [attr.aria-label]="t().nav.feed" [attr.aria-busy]="!session.current()" (scroll)="onScroll()">
      <div [style.height.%]="first() * 100"></div>
      @for (item of visible(); track item.key) {
        <app-reel class="page" role="article" [attr.data-kind]="item.kind" [item]="item" [current]="item === session.current()" [inert]="item !== session.current()"
          (details)="open()" (save)="save(item)" />
      } @empty {
        <p class="page loading" role="article">{{ t().loading }}</p>
      }
      <div [style.height.%]="after() * 100"></div>
      <div class="stage" [class.on]="player.visible()" [style.top.%]="session.index() * 100"><div #screen></div></div>
    </div>
    @if (session.current(); as item) {
      <app-drawer [item]="item" (closed)="reading.set(false); holdPlayer()" (rated)="rate(item, $event)" (paused)="pause($event)" />
    }
  `,
})
export class FeedPage {
  protected readonly t = inject(I18n).t;
  private readonly store = inject(Store);
  protected readonly session = inject(Session);
  protected readonly player = inject(ReelPlayer);
  private readonly lookup = inject(Lookup);
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  private readonly drawer = viewChild(Drawer);
  /** True while the side panel covers the video. */
  protected readonly reading = signal(false);
  private settling?: ReturnType<typeof setTimeout>;

  protected readonly first = computed(() => Math.max(0, this.session.index() - WINDOW));
  private readonly last = computed(() => Math.min(this.session.items().length, this.session.index() + WINDOW + 1));
  protected readonly visible = computed(() => this.session.items().slice(this.first(), this.last()));
  protected readonly after = computed(() => this.session.items().length - this.last());

  constructor() {
    this.player.onUnplayable = () => this.session.skip();
    this.session.start();
    afterNextRender(() => {
      const el = this.scroller().nativeElement;
      el.scrollTop = this.session.index() * el.clientHeight;
    });
    effect(() => {
      const item = this.session.current();
      const screen = this.screen().nativeElement;
      // Only a new item changes the video. Saving or rating the current one must not restart it.
      untracked(() => {
        const clip = item?.kind === 'clip' ? this.session.clip(item.ref) : undefined;
        if (clip?.platform === 'youtube') this.player.show(screen, clip.mediaId);
        else this.player.stop();
      });
    });
  }

  protected onScroll(): void {
    const el = this.scroller().nativeElement;
    const position = el.scrollTop / el.clientHeight;
    const index = Math.round(position);
    clearTimeout(this.settling);
    if (index === this.session.index()) return;
    if (Math.abs(position - index) < NEARLY_THERE) this.session.visit(index);
    else this.settling = setTimeout(() => this.session.visit(Math.round(el.scrollTop / el.clientHeight)), 120);
  }

  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (this.reading() || (event.key === ' ' && target.closest('button, a'))) return;
    const step = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    this.go(step);
  }

  /** A click on the video moves the keyboard into YouTube's frame. Bring it back, so the arrows keep working. */
  protected keepKeyboard(): void {
    setTimeout(() => {
      if (document.activeElement?.closest('.stage')) this.scroller().nativeElement.focus({ preventScroll: true });
    });
  }

  protected holdPlayer(): void {
    this.player.hold(this.reading() || document.hidden);
  }

  protected open(): void {
    this.reading.set(true);
    this.holdPlayer();
    this.drawer()?.open();
  }

  protected save(item: FeedItem): void {
    this.keep(item);
    this.store.toggleSaved(item.ref);
  }

  protected rate(item: FeedItem, value: Feedback): void {
    this.keep(item);
    this.store.setFeedback(item.ref, value);
    if (value === 'irrelevant' || value === 'unreliable') this.moveOn(item.ref);
  }

  protected pause(id: string): void {
    this.store.setCreatorState(id, 'paused');
    this.moveOn(id);
  }

  private moveOn(rejected: string): void {
    this.session.drop(rejected);
    this.drawer()?.close();
    this.go(1);
  }

  private go(step: number): void {
    const el = this.scroller().nativeElement;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: (Math.round(el.scrollTop / el.clientHeight) + step) * el.clientHeight, behavior: calm ? 'instant' : 'smooth' });
  }

  /** Listed videos exist only for this sitting, so store one the reader reacted to. */
  private keep(item: FeedItem): void {
    const clip = item.kind === 'clip' ? this.session.clip(item.ref) : undefined;
    if (!clip || this.store.clips().includes(clip)) return;
    this.store.putClip(clip);
    if (clip.platform === 'youtube') {
      void this.lookup.youtubeTitle(clip.mediaId).then(({ title }) => title && this.store.putClip({ ...clip, title }));
    }
  }
}

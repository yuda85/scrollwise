import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { creatorId, creatorUrl } from '../content/presets';
import { I18n } from '../core/i18n';
import { Lookup } from '../core/lookup';
import { Session } from '../core/session';
import { Store } from '../core/store';
import { YouTube } from '../core/youtube';
import { clipId } from '../domain/backup';
import { recommendCreators } from '../domain/feed';
import { ParsedLink, parseLink } from '../domain/links';
import { Clip, Creator, Platform, TOPICS, Topic } from '../domain/types';
import { Embed } from '../ui/embed';
import { VideoLanguage } from '../ui/video-language';

type CreatorLink = Extract<ParsedLink, { kind: 'creator' }>;
type ClipLink = Extract<ParsedLink, { kind: 'clip' }>;

interface Draft {
  link: CreatorLink | ClipLink;
  title?: string;
  name: string;
  /** Missing when the link does not say who made the video. The reader then types it. */
  handle?: string;
  topics: Topic[];
  language: Creator['language'];
  short: boolean;
}
const PLATFORMS: Platform[] = ['youtube', 'instagram', 'facebook'];
/** First guess, which the reader can change: Hebrew letters mean Hebrew. */
const spoken = (text: string): Creator['language'] => (/[א-ת]/.test(text) ? 'he' : 'en');

@Component({
  selector: 'app-creators',
  imports: [Embed, RouterLink, VideoLanguage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <h1>{{ t().nav.creators }}</h1>

      <form class="panel" (submit)="$event.preventDefault(); check(box.value)">
        <label for="link"><strong>{{ t().addTitle }}</strong></label>
        <p class="by">{{ t().addHint }}</p>
        <div class="row">
          <input #box id="link" class="field grow" dir="ltr" inputmode="url" autocomplete="off" placeholder="https://" [value]="text()" />
          <button class="btn primary">{{ t().check }}</button>
        </div>
        @if (busy()) { <p role="status">{{ t().checking }}</p> }
        @if (message(); as m) { <p role="status" class="note">{{ m }} @if (ready()) { <a routerLink="/feed">{{ t().watch }}</a> }</p> }
      </form>

      @if (draft(); as d) {
        <div class="panel">
          <p class="by">{{ d.link.kind === 'clip' ? t().foundClip : t().foundCreator }}{{ t().platforms[d.link.platform] }}</p>
          @if (d.title) { <p><strong><bdi>{{ d.title }}</bdi></strong></p> }
          @if (d.handle) {
            <label>{{ t().creatorName }}
              <input class="field" dir="auto" [value]="d.name" (input)="edit({ name: $any($event.target).value })" />
            </label>
          } @else {
            <div class="peek"><app-embed [target]="preview(d)" /></div>
            <label>{{ t().handle }}
              <input class="field" dir="ltr" autocapitalize="none" autocomplete="off" [value]="typed()" (input)="typed.set($any($event.target).value)" (change)="recognise()" />
            </label>
            <p class="by">{{ t().handleHint }}</p>
          }
          <p>{{ t().topicsLabel }}</p>
          <div class="chips">
            @for (topic of topics; track topic) {
              <button type="button" class="chip" [class.on]="d.topics.includes(topic)" [attr.aria-pressed]="d.topics.includes(topic)" (click)="toggle(topic)">{{ t().topics[topic] }}</button>
            }
          </div>
          <div class="line"><span class="grow" id="speaks">{{ t().speaks }}</span>
            <div class="segmented" role="group" aria-labelledby="speaks">
              @for (l of languages; track l) {
                <button type="button" [attr.aria-pressed]="d.language === l" (click)="edit({ language: l })">{{ t().languages[l] }}</button>
              }
            </div>
          </div>
          @if (hidden(d)) { <p class="note">{{ t().hiddenLanguage }}</p> }
          @if (d.link.kind === 'clip' && !d.link.knownShort) {
            <label class="check"><input type="checkbox" [checked]="d.short" (change)="edit({ short: $any($event.target).checked })" />{{ t().isShort }}</label>
          }
          <div class="row">
            <button class="btn primary" [disabled]="!creatorLink(d) || !d.topics.length || !d.short" (click)="approve(d)">{{ t().approve }}</button>
            <button class="btn" (click)="draft.set(null)">{{ t().discard }}</button>
          </div>
        </div>
      }

      <app-video-language />

      @if (suggestions().length) {
        <h2>{{ t().suggestions }}</h2>
        <div class="strip">
          @for (c of suggestions(); track c.id) {
            <div class="suggestion">
              <strong><bdi>{{ c.name }}</bdi></strong>
              <p class="by">{{ t().platforms[c.platform] }} · {{ t().topics[c.topics[0]] }}</p>
              <p>{{ c.about }}</p>
              <div class="row">
                <button class="btn primary" (click)="setState(c, 'active')">{{ t().follow }}</button>
                <button class="btn" (click)="setState(c, 'dismissed')">{{ t().dismiss }}</button>
              </div>
            </div>
          }
        </div>
      }

      <h2>{{ t().yours }}</h2>
      <input class="field" type="search" [placeholder]="t().filter" [attr.aria-label]="t().filter" (input)="query.set($any($event.target).value)" />
      @for (group of groups(); track group.platform) {
        <h3>{{ t().platforms[group.platform] }} <span class="count">{{ group.list.length }}</span></h3>
        @for (c of group.list; track c.id) {
          <div class="entry line" [class.dim]="c.state === 'paused'">
            <div class="grow">
              <a [href]="c.url" target="_blank" rel="noopener"><strong><bdi>{{ c.name }}</bdi></strong></a>
              @if (c.about) { <p>{{ c.about }}</p> }
              <p class="by">{{ status(c) }}</p>
            </div>
            <button class="btn" (click)="setState(c, c.state === 'paused' ? 'active' : 'paused')">{{ c.state === 'paused' ? t().resume : t().pause }}</button>
            <button class="btn" (click)="setState(c, 'dismissed')">{{ t().remove }}</button>
          </div>
        }
      }
    </div>
  `,
})
export class CreatorsPage {
  protected readonly t = inject(I18n).t;
  private readonly store = inject(Store);
  private readonly session = inject(Session);
  private readonly lookup = inject(Lookup);
  private readonly youtube = inject(YouTube);
  protected readonly topics = TOPICS;
  protected readonly languages: Creator['language'][] = ['he', 'en'];

  /** Filled by the share target when another app shares a link to ScrollWise. */
  readonly shareUrl = input<string>(undefined, { alias: 'url' });
  readonly shareText = input<string>(undefined, { alias: 'text' });
  readonly shareTitle = input<string>(undefined, { alias: 'title' });

  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  /** True once something was added and can be watched in the feed. */
  protected readonly ready = signal(false);
  protected readonly typed = signal('');
  protected readonly draft = signal<Draft | null>(null);
  protected readonly query = signal('');

  protected readonly suggestions = computed(() => recommendCreators(this.store.shownCreators(), this.store.liked(), 6));
  protected readonly groups = computed(() => {
    const q = this.query().trim().toLowerCase();
    const mine = this.store
      .shownCreators()
      .filter((c) => (c.state === 'active' || c.state === 'paused') && `${c.name} ${c.handle} ${c.about ?? ''}`.toLowerCase().includes(q));
    return PLATFORMS.map((platform) => ({ platform, list: mine.filter((c) => c.platform === platform) })).filter((g) => g.list.length);
  });

  constructor() {
    effect(() => {
      const shared = [this.shareUrl(), this.shareText(), this.shareTitle()].filter(Boolean).join(' ');
      if (shared) untracked(() => void this.check(shared));
    });
  }

  protected async check(text: string): Promise<void> {
    this.text.set(text);
    this.draft.set(null);
    this.message.set('');
    this.ready.set(false);
    this.typed.set('');
    const link = parseLink(text);
    if (link.kind === 'invalid') {
      this.message.set(this.t().linkErrors[link.reason]);
      return;
    }
    if (link.kind === 'creator') {
      const known = this.known(link.platform, link.handle);
      this.draft.set({ link, name: known?.name ?? link.handle, handle: link.handle, topics: known?.topics ?? [], language: known?.language ?? spoken(link.handle), short: true });
      return;
    }
    if (this.store.clips().some((c) => c.id === clipId(link.platform, link.mediaId))) {
      this.message.set(this.t().duplicate);
      return;
    }
    this.busy.set(true);
    const found = await this.lookup.details(link);
    this.busy.set(false);
    const page = found.creatorUrl ? parseLink(found.creatorUrl) : undefined;
    const handle = link.handle ?? (page?.kind === 'creator' ? page.handle : undefined);
    const known = handle ? this.known(link.platform, handle) : undefined;
    const name = known?.name ?? found.creatorName ?? handle ?? '';
    const language = known?.language ?? spoken(`${found.title ?? ''} ${name}`);
    this.draft.set({ link, title: found.title, name, handle, topics: known?.topics ?? [], language, short: link.knownShort });
  }

  protected edit(change: Partial<Draft>): void {
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected toggle(topic: Topic): void {
    this.draft.update((d) => d && { ...d, topics: d.topics.includes(topic) ? d.topics.filter((x) => x !== topic) : [...d.topics, topic] });
  }

  /** True when the creator would be added but not shown, because only Hebrew is on. */
  protected hidden(d: Draft): boolean {
    return d.language !== 'he' && this.store.prefs().videoLang === 'he';
  }

  /** The creator's page, from the link itself or from the username the reader typed. */
  protected creatorLink(d: Draft): CreatorLink | undefined {
    if (d.link.kind === 'creator') return d.link;
    const handle = d.handle ?? this.typed().trim().replace(/^@/, '');
    const page = handle ? parseLink(creatorUrl(d.link.platform, handle)) : undefined;
    return page?.kind === 'creator' ? page : undefined;
  }

  /** Fills in what is already known about a creator once the username is typed. */
  protected recognise(): void {
    const draft = this.draft();
    const page = draft && this.creatorLink(draft);
    const known = page && this.known(page.platform, page.handle);
    if (known) this.edit({ topics: known.topics, name: known.name, language: known.language });
  }

  protected preview(d: Draft): Clip {
    const link = d.link as ClipLink;
    return { id: clipId(link.platform, link.mediaId), platform: link.platform, mediaId: link.mediaId, url: link.url, topics: [] };
  }

  protected async approve(d: Draft): Promise<void> {
    const page = this.creatorLink(d);
    if (!page) return;
    // A channel link carries no @handle, so match a creator added earlier from a video by channel or by name.
    const sameChannel = (c: Creator) =>
      !!page.channelId && c.platform === page.platform && (c.channelId === page.channelId || c.name === d.name.trim());
    const existing = this.known(page.platform, page.handle) ?? this.store.creators().find(sameChannel);
    const channelId = existing?.channelId ?? page.channelId ?? (await this.findChannel(page));
    const creator: Creator = {
      ...(existing ?? { platform: page.platform, handle: page.handle, url: page.url, origin: 'link' }),
      id: existing?.id ?? creatorId(page.platform, page.handle),
      name: d.name.trim() || existing?.name || page.handle,
      topics: d.topics,
      language: d.language,
      state: 'active',
      ...(channelId ? { channelId } : {}),
    };
    this.store.putCreator(creator);
    const clip: Clip | undefined =
      d.link.kind === 'clip' ? { ...this.preview(d), title: d.title, creatorId: creator.id, topics: d.topics } : undefined;
    if (clip) this.store.putClip(clip);
    this.draft.set(null);
    this.text.set('');
    this.message.set(this.t().added(creator.name));
    this.ready.set(true);
    this.session.restart(clip);
  }

  protected setState(creator: Creator, state: Creator['state']): void {
    this.store.setCreatorState(creator.id, state);
    this.session.restart();
  }

  protected status(c: Creator): string {
    const t = this.t();
    if (c.state === 'paused') return t.paused;
    if (!c.channelId) return c.platform === 'youtube' ? t.syncManual : t.syncLinks;
    const sync = this.youtube.sync()[c.channelId];
    if (!sync) return t.syncWait;
    if ('error' in sync) return sync.error === 'offline' ? t.syncOffline : t.syncNone;
    return c.platform === 'youtube' ? t.syncOk(sync.count) : t.syncVia(sync.count);
  }

  private known(platform: Platform, handle: string): Creator | undefined {
    return this.store.creator(creatorId(platform, handle));
  }

  private async findChannel(page: CreatorLink): Promise<string | undefined> {
    return page.platform === 'youtube' ? this.youtube.channelId(page.handle).catch(() => undefined) : undefined;
  }
}

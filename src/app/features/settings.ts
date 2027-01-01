import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { Store } from '../core/store';
import { BackupResult, readBackup, writeBackup } from '../domain/backup';
import { Creator, Prefs, TOPICS, Topic } from '../domain/types';
import { VideoLanguage } from '../ui/video-language';

type Weight = 'off' | 'less' | 'normal' | 'more';
const WEIGHTS: Record<Exclude<Weight, 'off'>, number> = { less: 0.5, normal: 1, more: 1.7 };

@Component({
  selector: 'app-settings',
  imports: [VideoLanguage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <h1>{{ t().nav.settings }}</h1>
      @if (!store.persistent()) { <p class="note">{{ t().notPersistent }}</p> }
      @if (!installed) { <p class="panel">{{ t().install }}</p> }

      <div class="entry line"><span class="grow" id="lang">{{ t().language }}</span>
        <div class="segmented" role="group" aria-labelledby="lang">
          <button lang="he" [attr.aria-pressed]="store.prefs().lang === 'he'" (click)="set({ lang: 'he' })">עברית</button>
          <button lang="en" [attr.aria-pressed]="store.prefs().lang === 'en'" (click)="set({ lang: 'en' })">English</button>
        </div>
      </div>
      <app-video-language />
      <div class="entry line"><span class="grow" id="theme">{{ t().theme }}</span>
        <div class="segmented" role="group" aria-labelledby="theme">
          <button [attr.aria-pressed]="store.prefs().theme === 'dark'" (click)="set({ theme: 'dark' })">{{ t().dark }}</button>
          <button [attr.aria-pressed]="store.prefs().theme === 'light'" (click)="set({ theme: 'light' })">{{ t().light }}</button>
        </div>
      </div>
      <label class="entry line"><span class="grow">{{ t().textOnly }}</span>
        <input type="checkbox" [checked]="store.prefs().textOnly" (change)="set({ textOnly: $any($event.target).checked }, true)" />
      </label>
      <p class="by">{{ t().videoNote }}</p>

      <h2 #topicsTitle>{{ t().topicsTitle }}</h2>
      @for (topic of topics; track topic) {
        <div class="entry line"><span class="grow" [id]="'topic-' + topic">{{ t().topics[topic] }}</span>
          <div class="segmented" role="group" [attr.aria-labelledby]="'topic-' + topic">
            @for (w of weights; track w) {
              <button [attr.aria-pressed]="weight(topic) === w" (click)="setWeight(topic, w)">{{ t().weights[w] }}</button>
            }
          </div>
        </div>
      }

      <h2>{{ t().keyTitle }}</h2>
      <p class="by">{{ t().keyHelp }}</p>
      <form class="row" (submit)="$event.preventDefault(); store.setYoutubeKey(key.value.trim()); keySaved.set(true)">
        <input #key class="field grow" type="password" dir="ltr" autocomplete="off" [attr.aria-label]="t().keyTitle" [value]="store.youtubeKey()" />
        <button class="btn">{{ t().keySave }}</button>
      </form>
      @if (keySaved()) { <p role="status">{{ t().keySaved }}</p> }

      <h2>{{ t().backup }}</h2>
      <div class="row">
        <button class="btn" (click)="exportFile()">{{ t().exportFile }}</button>
        <label class="btn">{{ t().importFile }}<input class="visually-hidden" type="file" accept="application/json,.json" (change)="readFile($any($event.target))" /></label>
      </div>
      @if (incoming(); as result) {
        @if (result.ok) {
          <p role="status">{{ t().importPreview(followed(result.data.creators), size(result.data.saved), result.data.shelf.length, result.skipped) }}</p>
          <div class="row">
            <button class="btn primary" (click)="merge(result)">{{ t().importConfirm }}</button>
            <button class="btn" (click)="incoming.set(null)">{{ t().discard }}</button>
          </div>
        } @else { <p class="note" role="status">{{ t().importErrors[result.reason] }}</p> }
      }
      @if (merged()) { <p role="status">{{ t().importDone }}</p> }

      <h2>{{ t().reset }}</h2>
      <p class="by">{{ t().resetHelp }}</p>
      <button class="btn" (click)="reset()">{{ t().reset }}</button>
      @if (wasReset()) { <p role="status">{{ t().resetDone }}</p> }
    </div>
  `,
})
export class SettingsPage {
  private readonly topicsTitle = viewChild.required<ElementRef<HTMLElement>>('topicsTitle');

  constructor() {
    const { fragment } = inject(ActivatedRoute).snapshot;
    afterNextRender(() => {
      if (fragment === 'topics') this.topicsTitle().nativeElement.scrollIntoView();
    });
  }

  protected readonly t = inject(I18n).t;
  protected readonly store = inject(Store);
  private readonly session = inject(Session);
  protected readonly topics = TOPICS;
  protected readonly weights: Weight[] = ['off', 'less', 'normal', 'more'];
  protected readonly installed = matchMedia('(display-mode: standalone)').matches;
  protected readonly incoming = signal<BackupResult | null>(null);
  protected readonly merged = signal(false);
  protected readonly keySaved = signal(false);
  protected readonly wasReset = signal(false);

  protected set(change: Partial<Prefs>, rebuild = false): void {
    this.store.setPrefs(change);
    if (rebuild) this.session.restart();
  }

  protected weight(topic: Topic): Weight {
    const { blockedTopics, topicWeights } = this.store.prefs();
    if (blockedTopics.includes(topic)) return 'off';
    const value = topicWeights[topic] ?? 1;
    return value < 1 ? 'less' : value > 1 ? 'more' : 'normal';
  }

  protected setWeight(topic: Topic, weight: Weight): void {
    const { blockedTopics, topicWeights } = this.store.prefs();
    const blocked = blockedTopics.filter((x) => x !== topic);
    this.set(
      weight === 'off'
        ? { blockedTopics: [...blocked, topic] }
        : { blockedTopics: blocked, topicWeights: { ...topicWeights, [topic]: WEIGHTS[weight] } },
      true,
    );
  }

  protected exportFile(): void {
    const url = URL.createObjectURL(new Blob([writeBackup(this.store.snapshot(), new Date())], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `scrollwise-${this.store.today()}.json` });
    link.click();
    URL.revokeObjectURL(url);
  }

  protected async readFile(field: HTMLInputElement): Promise<void> {
    const file = field.files?.[0];
    field.value = '';
    this.merged.set(false);
    if (file) this.incoming.set(readBackup(await file.text()));
  }

  protected merge(result: Extract<BackupResult, { ok: true }>): void {
    this.store.merge(result.data);
    this.incoming.set(null);
    this.merged.set(true);
    this.session.restart();
  }

  protected reset(): void {
    this.store.resetPersonalization();
    this.session.restart();
    this.wasReset.set(true);
  }

  protected followed(creators: Creator[]): number {
    return creators.filter((c) => c.state === 'active' || c.state === 'paused').length;
  }

  protected size(record: object): number {
    return Object.keys(record).length;
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { I18n } from '../core/i18n';
import { Clip } from '../domain/types';

/** Facebook lays its plugins out for a fixed width, so it has to match the space in the feed. */
const width = () => Math.min(544, innerWidth);

/** Address of the platform's official player. Built only from ids and links that `parseLink` accepted. */
export function embedUrl(clip: Clip): string {
  const q = encodeURIComponent;
  switch (clip.platform) {
    case 'youtube':
      return `https://www.youtube-nocookie.com/embed/${q(clip.mediaId)}?playsinline=1&rel=0`;
    case 'instagram':
      return `${clip.url}embed/`;
    case 'facebook':
      return `https://www.facebook.com/plugins/video.php?href=${q(clip.url)}&show_text=false&autoplay=true&width=${width()}`;
  }
}

@Component({
  selector: 'app-embed',
  host: { '[class.facebook]': "target().platform === 'facebook'" },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<iframe
    [src]="src()"
    [title]="title()"
    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"
  ></iframe>`,
})
export class Embed {
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly t = inject(I18n).t;
  readonly target = input.required<Clip>();
  protected readonly src = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl(this.target())));
  protected readonly title = computed(() => this.t().platforms[this.target().platform]);
}

import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18n } from '../core/i18n';
import { Card } from '../domain/types';
import { Icon } from './icon';

/** A card's text and source. */
@Component({
  selector: 'app-idea',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="meta">
      <span class="chip">{{ t().topics[card().topics[0]] }}</span>
      <span>{{ t().kinds[card().kind] }}</span>
      @if (card().status !== 'approved') { <span>{{ t().unapproved }}</span> }
    </div>
    <div lang="he" dir="rtl" class="card-text">
      <h2>{{ card().question }}</h2>
      <p>{{ card().body }}</p>
      <div class="apply"><strong>{{ t().tryToday }}</strong><p>{{ card().application }}</p></div>
    </div>
    <a class="source" [href]="card().source.url" target="_blank" rel="noopener">
      <app-icon name="external" /><bdi>{{ card().source.title }}</bdi><span class="by"><bdi>{{ card().source.author }}</bdi></span>
    </a>
  `,
})
export class Idea {
  protected readonly t = inject(I18n).t;
  readonly card = input.required<Card>();
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { Store } from '../core/store';
import { Prefs } from '../domain/types';

/** Chooses between Hebrew videos only and every language. */
@Component({
  selector: 'app-video-language',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="entry line"><span class="grow" id="video-lang">{{ t().videoLang }}</span>
      <div class="segmented" role="group" aria-labelledby="video-lang">
        @for (choice of choices; track choice) {
          <button [attr.aria-pressed]="store.prefs().videoLang === choice" (click)="choose(choice)">{{ t().videoLangs[choice] }}</button>
        }
      </div>
    </div>
  `,
})
export class VideoLanguage {
  protected readonly t = inject(I18n).t;
  protected readonly store = inject(Store);
  private readonly session = inject(Session);
  protected readonly choices: Prefs['videoLang'][] = ['he', 'all'];

  protected choose(videoLang: Prefs['videoLang']): void {
    if (videoLang === this.store.prefs().videoLang) return;
    this.store.setPrefs({ videoLang });
    this.session.restart();
  }
}

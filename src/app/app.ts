import { DOCUMENT, ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { I18n } from './core/i18n';
import { Store } from './core/store';
import { Icon, IconName } from './ui/icon';

@Component({
  selector: 'app-root',
  imports: [Icon, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main><router-outlet /></main>
    <nav>
      <img class="mark" src="icons/mark.png" alt="ScrollWise" width="26" height="32" />
      @for (tab of tabs; track tab) {
        <a [routerLink]="'/' + tab" routerLinkActive="on" ariaCurrentWhenActive="page"><app-icon [name]="tab" />{{ t().nav[tab] }}</a>
      }
    </nav>
  `,
})
export class App {
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly tabs = ['feed', 'creators', 'library', 'settings'] as const satisfies IconName[];

  constructor() {
    const store = inject(Store);
    const document = inject(DOCUMENT);
    effect(() => {
      const root = document.documentElement;
      root.lang = store.prefs().lang;
      root.dir = this.i18n.dir();
      root.dataset['theme'] = store.prefs().theme;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', store.prefs().theme === 'light' ? '#F4F6FB' : '#0A1223');
    });
  }
}

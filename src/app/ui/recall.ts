import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output } from '@angular/core';
import { I18n } from '../core/i18n';
import { Card } from '../domain/types';

@Component({
  selector: 'app-recall',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="recall-q">{{ card().recall.question }}</p>
    @if (shown()) {
      <p class="recall-a">{{ card().recall.answer }}</p>
      @if (scored() && !answered()) {
        <div class="row">
          <button class="btn primary" (click)="answer(true)">{{ t().remembered }}</button>
          <button class="btn" (click)="answer(false)">{{ t().missed }}</button>
        </div>
      }
    } @else {
      <button class="btn" (click)="shown.set(true)">{{ t().showAnswer }}</button>
    }
  `,
})
export class Recall {
  protected readonly t = inject(I18n).t;
  readonly card = input.required<Card>();
  /** Whether the reader marks the answer, which sets the next review date. */
  readonly scored = input(false);
  readonly answer$ = output<boolean>({ alias: 'answered' });
  // Both start over when another card's question takes this place.
  protected readonly shown = linkedSignal({ source: this.card, computation: () => false });
  protected readonly answered = linkedSignal({ source: this.card, computation: () => false });

  protected answer(remembered: boolean): void {
    this.answered.set(true);
    this.answer$.emit(remembered);
  }
}

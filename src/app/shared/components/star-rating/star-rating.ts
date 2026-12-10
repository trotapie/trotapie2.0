import {Component, computed, inject, input} from '@angular/core';
import {LanguageService} from '../../../core/services/language.service';

@Component({
  selector: 'tp-star-rating',
  templateUrl: './star-rating.html',
  styleUrl: './star-rating.scss',
})
export class StarRating {
  readonly stars = input<number|string|null>(0);
  readonly showValue = input(false);
  private readonly language = inject(LanguageService);
  protected readonly count = computed(() => Math.min(5, Math.max(0, Number(this.stars()) || 0)));
  protected readonly fills = computed(() => {
    const count = this.count();
    return Array.from({length: Math.ceil(count)}, (_, index) => (1 - Math.min(1, count - index)) * 100);
  });
  protected readonly label = computed(() => {
    const count = this.count();
    return (count === 1
      ? this.language.translateText('{n} estrella', '{n} star')
      : this.language.translateText('{n} estrellas', '{n} stars')).replace('{n}', String(count));
  });
}

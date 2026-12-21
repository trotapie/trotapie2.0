import {CopyContent} from '../../../../shared/components/text-editor-panel/copy-content';
import { Component, ElementRef, inject, input, output, TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Button } from '../../../../shared/components/button/button';
import { ImageCard } from '../../../../shared/components/image-card/image-card';
import { State } from '../../../../shared/components/state/state';
import { LanguageService } from '../../../../core/services/language.service';
import type { Page, TravelRecord } from '../../../../data/models/travel-record';
import type { PublicCopyField } from '../../../../shared/models/public-copy-editor';
import { DESTINATION_COPY } from '../../../../../../supabase/functions/_shared/destination-copy';
import type { CopyBlock } from '../../../../../../supabase/functions/_shared/quote-copy';
import { hotelBadges } from '../../utils/hotel-badges';

type HotelCopyKey = Exclude<keyof typeof DESTINATION_COPY.hoteles, 'titulo' | 'verMas'>;

@Component({
  selector: 'tp-hotel-suggestions',
  imports: [CopyContent, RouterLink, Button, ImageCard, State, NgTemplateOutlet],
  templateUrl: './hotel-suggestions.html',
  styleUrl: './hotel-suggestions.scss',
})
export class HotelSuggestions {
  private languageService = inject(LanguageService);
  page = input.required<Page>();
  destinationId = input.required<number>();
  heading = input.required<string>();
  copy = input<CopyBlock>({});
  copyEditor = input<TemplateRef<PublicCopyField>|null>(null);
  selected = output<TravelRecord>();
  protected badges(record: TravelRecord) {
    return hotelBadges(record.raw, (es, en) => this.text(es, en));
  }
  private readonly headingElement = viewChild.required<ElementRef<HTMLElement>>('hotelHeading');
  focusHeading() {
    const heading = this.headingElement().nativeElement;
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'start'});
  }
  field(key:HotelCopyKey):PublicCopyField {
    return {group:'hoteles',key,fallback:DESTINATION_COPY.hoteles[key]};
  }
  hotelText(key:HotelCopyKey,english:string) {
    return this.copy().hoteles?.[key] ?? this.text(DESTINATION_COPY.hoteles[key],english);
  }
  text(es: string, en?: string) {
    return this.languageService.translateText(es, en);
  }
}

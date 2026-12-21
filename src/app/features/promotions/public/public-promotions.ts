import {CopyContent} from '../../../shared/components/text-editor-panel/copy-content';
import {Component, computed, inject, input, resource, signal, TemplateRef} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {LanguageService} from '../../../core/services/language.service';
import {PROMOTION_CATEGORIES, type PublicPromotion} from '../../../data/models/promotion';
import {PromotionsService} from '../../../data/queries/promotions.service';
import {Button} from '../../../shared/components/button/button';
import {State} from '../../../shared/components/state/state';
import type {PublicCopyField} from '../../../shared/models/public-copy-editor';
import {PROMOTIONS_COPY} from '../../../../../supabase/functions/_shared/promotions-copy';
import type {CopyBlock} from '../../../../../supabase/functions/_shared/quote-copy';
import {agencyWhatsAppUrl} from '../../quotations/models/quote-whatsapp';
import {QuoteCopyService} from '../../quotations/services/quote-copy.service';

type CopyGroup = keyof typeof PROMOTIONS_COPY;

@Component({
  selector:'tp-public-promotions',
  imports: [CopyContent, Button, State, RouterLink, NgTemplateOutlet],
  templateUrl:'./public-promotions.html',
  styleUrl:'./public-promotions.scss',
})
export class PublicPromotions {
  private readonly language = inject(LanguageService);
  private readonly service = inject(PromotionsService);
  private readonly copyService = inject(QuoteCopyService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  readonly editor = input<TemplateRef<PublicCopyField>|null>(null);
  readonly detailId = computed(() => this.editor() ? null : this.params()?.get('id') ?? null);
  readonly categories = PROMOTION_CATEGORIES;
  readonly category = signal<PublicPromotion['categoria']>('');
  private readonly locale = computed(() => this.language.language());
  readonly catalog = resource({
    params: () => this.editor() || this.detailId() !== null ? undefined : this.locale(),
    loader: ({params, abortSignal}) => this.service.listPublic(params, abortSignal),
  });
  readonly detail = resource({
    params: () => {
      const id = this.detailId();
      return id === null ? undefined : {id, language:this.locale()};
    },
    loader: ({params, abortSignal}) => this.service.detail(params.id, params.language, abortSignal),
  });
  readonly copy = resource({
    params: () => this.editor() || this.detailId() !== null ? undefined : this.locale(),
    loader: ({params}): Promise<CopyBlock> => this.copyService.loadLanguage(params, 'promociones').catch(() => ({})),
  });
  readonly offers = computed(() => this.catalog.hasValue() ? this.catalog.value() : []);
  readonly filtered = computed(() => {
    const category = this.category();
    return category ? this.offers().filter(offer => offer.categoria === category) : this.offers();
  });
  private readonly dateFormat = computed(() => new Intl.DateTimeFormat(this.locale(), {dateStyle:'medium', timeZone:'UTC'}));
  private readonly percentFormat = computed(() => new Intl.NumberFormat(this.locale(), {
    style:'percent', maximumFractionDigits:2,
  }));
  readonly notificationLink = agencyWhatsAppUrl('Hola, me gustaría recibir avisos de nuevas promociones de Trotapie.');

  text(value: string) {
    return this.language.translateText(value);
  }
  field<G extends CopyGroup>(group: G, key: keyof (typeof PROMOTIONS_COPY)[G] & string, variant?: PublicCopyField['variant']): PublicCopyField {
    return {group,key,fallback:PROMOTIONS_COPY[group][key] as string,variant};
  }
  countLabel(count: number) {
    return count === 1 ? this.text('promoción') : this.language.translate('promociones').toLocaleLowerCase(this.locale());
  }
  copyText({group,key,fallback}: PublicCopyField) {
    return (this.copy.hasValue() ? this.copy.value()[group]?.[key] : undefined) ?? this.text(fallback);
  }
  date(date: string) {
    return this.dateFormat().format(new Date(`${date}T00:00:00Z`));
  }
  price(amount: number, currency: string) {
    return new Intl.NumberFormat(this.locale(), {style:'currency', currency}).format(amount);
  }
  labels(offer: PublicPromotion) {
    const labels = [...new Set(offer.etiqueta.split(/\r?\n/).map(label => label.trim()).filter(Boolean))];
    const discount = offer.descuento_porcentaje;
    if (discount !== null && !labels.some(label => {
      const match = /^[-−]?\s*(\d+(?:[.,]\d+)?)\s*%$/.exec(label);
      return match && Number(match[1].replace(',','.')) === discount;
    })) {
      labels.unshift(`−${this.percentFormat().format(discount / 100)}`);
    }
    return labels;
  }
  contact(title: string) {
    return agencyWhatsAppUrl(`Hola, me interesa la promoción ${title}.`);
  }
}

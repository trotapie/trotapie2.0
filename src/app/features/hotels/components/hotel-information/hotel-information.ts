import {CopyContent} from '../../../../shared/components/text-editor-panel/copy-content';
import {CopyIcon} from '../../../../shared/components/text-editor-panel/copy-icon';
import { Component, computed, input, output, signal, inject, afterNextRender, DestroyRef, DOCUMENT, ElementRef, Injector, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HotelHorarios, HotelPlanTodoIncluido } from '../../../../data/models/hotel-estancia.interface';
import { Button } from '../../../../shared/components/button/button';
import { Icon } from '../../../../shared/components/icon/icon';
import { TpToastService } from '../../../../shared/services/tp-toast.service';
import { LanguageService } from '../../../../core/services/language.service';
import type { PublicCopyField } from '../../../../shared/models/public-copy-editor';
import { HOTEL_COPY } from '../../../../../../supabase/functions/_shared/hotel-copy';
import { parseCopyIcon } from '../../../../../../supabase/functions/_shared/quote-copy';
import type { HotelRegimeDetails } from '../../../../data/utils/hotel-regime-details';
import { parseSvgPathIcon } from '../../../../shared/utils/svg-path-icon';
import { SvgPathIcon } from '../../../../shared/components/svg-path-icon/svg-path-icon';
import { hasRichTextMarkup, richTextTemplate } from '../../../../shared/utils/rich-text';

type InformationKey = keyof typeof HOTEL_COPY.informacion;
type RegimeContent = {
  id: number;
  label: string;
  description: string;
  formattedDescription?: string;
  hotelPlan?: string;
};
type HotelSection = {
  key: string;
  label: string;
  icon: string;
  copyKey?: InformationKey;
  iconKey?: InformationKey;
  svg?: ReturnType<typeof parseSvgPathIcon>;
  regimes?: RegimeContent[];
};

export interface HotelInformationData {
  id: number;
  nombre_hotel?: string;
  descripcion?: string;
  ubicacion?: string;
  horarios?: HotelHorarios | null;
  actividades?: Array<{ id?: number; descripcion?: string; nombre?: string }>;
  regimenes?: HotelRegimeDetails[];
  plan_todo_incluido?: HotelPlanTodoIncluido | null;
}

@Component({
  selector: 'tp-hotel-information',
  imports: [CopyIcon, CopyContent, Button, Icon, RouterLink, NgTemplateOutlet, SvgPathIcon],
  templateUrl: './hotel-information.html',
  styleUrl: './hotel-information.scss',
})
export class HotelInformation {
  hotel = input.required<HotelInformationData>();
  adultsOnly = input(false);
  readonly copy = input<Readonly<Record<string,string>>>({});
  readonly copyEditor = input<TemplateRef<PublicCopyField>|null>(null);
  locationRequested = output<void>();
  selected = signal<string | null>(null);
  sharing = signal(false);
  private toast = inject(TpToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);
  private selectionVersion = 0;
  private static nextId = 0;
  private instanceId = `hotel-information-${HotelInformation.nextId++}`;
  tabs = computed<HotelSection[]>(() => {
    const hotel = this.hotel();
    const tabs: HotelSection[] = [
      { key: 'hours', label: this.copyText('horarios', 'Hours'), icon: 'clock', copyKey: 'horarios', iconKey:'iconoHorarios' },
      { key: 'description', label: this.copyText('elHotel', 'The hotel'), icon: 'quote', copyKey: 'elHotel', iconKey:'iconoHotel' },
      { key: 'amenities', label: this.copyText('amenidades', 'Amenities'), icon: 'star', copyKey: 'amenidades', iconKey:'iconoAmenidades' },
    ];
    const regimes = hotel.regimenes ?? [];
    const [firstRegime] = regimes;
    if (firstRegime || this.copyEditor()) {
      const grouped = regimes.length > 1 || !!this.copyEditor();
      const iconRegime = grouped ? regimes.find(regime => regime.muestra_plan_todo_incluido) : firstRegime;
      tabs.push({
        key: 'meal-plans',
        label: grouped ? this.copyText('planesAlimentos', 'Meal plans') : firstRegime.descripcion,
        copyKey: grouped ? 'planesAlimentos' : undefined,
        iconKey: grouped ? 'iconoPlanesAlimentos' : undefined,
        icon: 'utensils',
        svg: parseSvgPathIcon(iconRegime?.icono_svg),
        regimes: regimes.map(regime => ({
          id: regime.id,
          label: regime.descripcion,
          description: regime.descripcion_general,
          formattedDescription: hasRichTextMarkup(regime.descripcion_general)
            ? richTextTemplate(this.document, regime.descripcion_general).innerHTML : undefined,
          hotelPlan: regime.muestra_plan_todo_incluido ? hotel.plan_todo_incluido?.descripcion : undefined,
        })),
      });
    }
    // tabs.push({ key: 'policies', label: this.text('Políticas', 'Policies'), icon: 'lock' });
    return tabs;
  });
  schedules = computed(() => {
    const hours = this.hotel().horarios;
    const breakfast = this.range(hours?.desayuno_desde, hours?.desayuno_hasta);
    return [
      { label: this.text('Entrada', 'Check-in'), value: this.range(hours?.check_in_desde, hours?.check_in_hasta) },
      { label: this.text('Salida', 'Check-out'), value: hours?.check_out || '' },
      ...(breakfast ? [{label: this.text('Desayuno', 'Breakfast'), value: breakfast}] : []),
    ];
  });
  protected readonly policies = computed(() => {
    const pending = this.text('Por confirmar', 'To be confirmed');
    return [
      {label: this.text('Menores', 'Children'), value: this.adultsOnly() ? this.text('Solo adultos', 'Adults only') : pending},
      {label: this.text('Mascotas', 'Pets'), value: pending},
      {label: this.text('Depósito', 'Deposit'), value: pending},
      {label: this.text('Formas de pago', 'Payment methods'), value: pending},
    ];
  });
  private languageService = inject(LanguageService);
  text(es: string, en?: string) { return this.copyEditor() ? es : this.languageService.translateText(es, en); }
  tabIcon(key:InformationKey, regimeIcon?:HotelSection['svg']) {
    return parseCopyIcon(this.copy()[key]) ?? (regimeIcon ? null : parseCopyIcon(HOTEL_COPY.informacion[key]));
  }
  iconField(key:InformationKey,label:InformationKey):PublicCopyField {
    return {...this.copyField(key),iconLabel:HOTEL_COPY.informacion[label]};
  }
  copyText(key: InformationKey, english: string) {
    return this.copy()[key] ?? this.text(HOTEL_COPY.informacion[key],english);
  }
  copyField(key: InformationKey, icon?: string, variant?: PublicCopyField['variant']):PublicCopyField {
    return {group:'informacion',key,fallback:HOTEL_COPY.informacion[key],icon,variant};
  }
  tabId(key: string) { return `${this.instanceId}-tab-${key}`; }
  panelId(key: string) { return `${this.instanceId}-panel-${key}`; }
  private range(start?: string, end?: string) { return [start, end].filter(Boolean).join(' – '); }
  select(key: string) {
    this.selected.update(current => current === key ? null : key);
    const version = ++this.selectionVersion;
    if (this.selected() === null) return;
    afterNextRender(() => {
      void this.scrollToSection(key, version);
    }, { injector: this.injector });
  }
  private async scrollToSection(key: string, version: number) {
    // Wait for both the previous panel to close and the new one to open.
    // Their final heights determine the trigger's position, especially on mobile.
    const host = this.host.nativeElement;
    await Promise.allSettled(host.getAnimations({ subtree: true }).map(animation => animation.finished));
    if (this.destroyRef.destroyed || version !== this.selectionVersion || this.selected() !== key) return;
    const trigger = host.querySelector<HTMLElement>(`#${this.tabId(key)}`);
    if (!trigger) return;
    const tabs = trigger.closest<HTMLElement>('.hotel-tabs');
    const target = tabs && getComputedStyle(tabs).display === 'grid'
      ? tabs
      : trigger.parentElement || trigger;
    // The public page scrolls inside main, not the window. Scrolling that
    // container also keeps the section clear of the fixed header and footer.
    let container = host.parentElement;
    while (container && !/(auto|scroll)/.test(getComputedStyle(container).overflowY)) {
      container = container.parentElement;
    }
    const behavior: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (container) {
      container.scrollTo({ top: container.scrollTop + target.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientTop - 12, behavior });
    } else {
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - 12, behavior });
    }
  }
  navigateTabs(event: KeyboardEvent, index: number) {
    const offsets: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 };
    if (!(event.key in offsets) && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const count = this.tabs().length;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + offsets[event.key] + count) % count;
    (event.currentTarget as HTMLElement).closest('.hotel-tabs')?.querySelector<HTMLButtonElement>(`#${this.tabId(this.tabs()[next].key)}`)?.focus();
  }
  async share() {
    if (this.sharing()) return;
    this.sharing.set(true);
    const path = /^\/hoteles\/[^/]+\/[^/]+$/.test(location.pathname)
      ? location.pathname : `/hotel/${this.hotel().id}`;
    const url = new URL(path, location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: this.hotel().nombre_hotel || 'Trotapie', url });
      else {
        await navigator.clipboard.writeText(url);
        this.toast.show({ variant: 'success', title: this.text('Enlace copiado', 'Link copied'), message: this.text('Ya puedes compartir este hotel.', 'You can now share this hotel.') });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.toast.show({ variant: 'error', title: this.text('No se pudo compartir', 'Unable to share'), message: this.text('Puedes copiar el enlace desde la barra del navegador.', 'You can copy the link from your browser address bar.') });
    } finally { this.sharing.set(false); }
  }
}

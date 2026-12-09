import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {protectUnsavedChanges} from '../../../core/guards/unsaved-changes.guard';
import {PROMOTION_CATEGORIES, promotionValidation, type AdminPromotion, type PromotionDraft} from '../../../data/models/promotion';
import {PromotionsService} from '../../../data/queries/promotions.service';
import {Button} from '../../../shared/components/button/button';
import {Field} from '../../../shared/components/field/field';
import {State} from '../../../shared/components/state/state';
import {TpToastService} from '../../../shared/services/tp-toast.service';

const emptyPromotion = (): PromotionDraft => ({
  titulo:'',categoria:'',imagen_principal:'',etiqueta:'',condiciones:'',
  precio_promocional:null,precio_anterior:null,descuento_porcentaje:null,moneda:'MXN',
  vigencia_desde:'',vigencia_hasta:'',viaje_desde:'',viaje_hasta:'',publicada:false,
});

@Component({
  selector:'tp-promotions-admin',
  imports:[FormsModule, RouterLink, Button, Field, State],
  templateUrl:'./promotions-admin.html',
  styleUrl:'./promotions-admin.scss',
})
export class PromotionsAdmin implements OnInit {
  private readonly service = inject(PromotionsService);
  private readonly toast = inject(TpToastService);
  readonly categories = PROMOTION_CATEGORIES;
  readonly prices = [
    {key:'precio_promocional',label:'Precio promocional',max:9999999999.99},
    {key:'precio_anterior',label:'Precio anterior',max:9999999999.99},
    {key:'descuento_porcentaje',label:'Descuento (%)',max:100},
  ] as const;
  readonly dates = [
    {key:'vigencia_desde',label:'Vigencia desde'},
    {key:'vigencia_hasta',label:'Vigencia hasta'},
    {key:'viaje_desde',label:'Viaje desde'},
    {key:'viaje_hasta',label:'Viaje hasta'},
  ] as const;
  readonly promotions = signal<AdminPromotion[]>([]);
  readonly id = signal<number|null>(null);
  readonly draft = signal<PromotionDraft|null>(null);
  private readonly original = signal<PromotionDraft|null>(null);
  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.original()));
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly formError = signal('');
  private readonly pending = protectUnsavedChanges(() => this.dirty(), () => this.saving());

  ngOnInit() { void this.load(); }
  canDeactivate() { return this.pending.confirm(); }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.promotions.set(await this.service.listAdmin());
    } catch {
      this.error.set('No pudimos cargar las promociones.');
    } finally {
      this.loading.set(false);
    }
  }

  edit(offer?: AdminPromotion) {
    if (this.saving() || !this.pending.confirm()) return;
    const {id, ...draft} = offer ?? {...emptyPromotion(),id:null};
    this.id.set(id);
    this.original.set(draft);
    this.draft.set(draft);
    this.formError.set('');
  }

  close() {
    if (this.saving() || !this.pending.confirm()) return;
    this.original.set(null);
    this.draft.set(null);
    this.formError.set('');
  }

  set<K extends keyof PromotionDraft>(key: K, value: PromotionDraft[K]) {
    this.draft.update(draft => draft ? {...draft,[key]:value} : draft);
  }

  categoryLabel(category: PromotionDraft['categoria']) {
    return this.categories.find(option => option.value === category)?.label ?? 'Sin categoría';
  }

  async save() {
    const draft = this.draft();
    if (!draft || this.saving() || !this.dirty()) return;
    const offer = {
      ...draft,titulo:draft.titulo.trim(),imagen_principal:draft.imagen_principal.trim(),
      etiqueta:draft.etiqueta.trim(),condiciones:draft.condiciones.trim(),moneda:draft.moneda.trim().toUpperCase(),
    };
    const validation = promotionValidation(offer);
    this.formError.set(validation);
    if (validation) return;
    this.saving.set(true);
    this.pending.sync();
    try {
      const id = await this.service.save(offer, this.id());
      this.promotions.update(items => this.id() === null ? [{...offer,id},...items] :
        items.map(item => item.id === id ? {...offer,id} : item));
      this.original.set(null);
      this.draft.set(null);
      this.toast.success('Promoción guardada.');
    } catch {
      this.formError.set('No pudimos confirmar el guardado. Revisa los datos e intenta de nuevo.');
    } finally {
      this.saving.set(false);
      this.pending.sync();
    }
  }
}

import {Injectable, inject} from '@angular/core';
import {ClientService} from '../../core/services/client.service';
import {HotelesService} from './hoteles.service';
import type {AdminPromotion, PromotionCopy, PromotionDraft, PublicPromotion} from '../models/promotion';

const spanishId = 1;
const columns = `id,categoria,imagen_principal,precio_promocional,precio_anterior,descuento_porcentaje,moneda,
  vigencia_desde,vigencia_hasta,viaje_desde,viaje_hasta,
  traducciones:promociones_traducciones (idioma_id,titulo,etiqueta,condiciones)`;
type PromotionRow = Omit<PublicPromotion,keyof PromotionCopy|'categoria'> & {
  categoria: PublicPromotion['categoria']|null;
  traducciones: (PromotionCopy & {idioma_id:number})[];
};

function localize(row: PromotionRow, languageId: number): PublicPromotion {
  const {traducciones, categoria, ...data} = row;
  const copy = traducciones.find(item => item.idioma_id === languageId) ??
    traducciones.find(item => item.idioma_id === spanishId) ?? traducciones[0];
  return {...data, categoria:categoria ?? '', titulo:copy?.titulo ?? '', etiqueta:copy?.etiqueta ?? '', condiciones:copy?.condiciones ?? ''};
}

@Injectable({providedIn:'root'})
export class PromotionsService {
  private readonly client = inject(ClientService).client;
  private readonly languages = inject(HotelesService);

  async listPublic(language: string, signal: AbortSignal): Promise<PublicPromotion[]> {
    const languageId = await this.languages.getIdiomaId(language);
    const {data, error} = await this.client.from('promociones_vigentes').select(columns)
      .order('vigencia_hasta').order('id').abortSignal(signal).overrideTypes<PromotionRow[],{merge:false}>();
    if (error) throw error;
    return (data ?? []).map(row => localize(row, languageId)).filter(promotion => promotion.titulo.trim());
  }

  async detail(id: string, language: string, signal: AbortSignal): Promise<PublicPromotion|null> {
    const promotionId = Number(id);
    if (!/^\d+$/.test(id) || !Number.isSafeInteger(promotionId) || promotionId <= 0) return null;
    const languageId = await this.languages.getIdiomaId(language);
    const {data, error} = await this.client.from('promociones_vigentes').select(columns).eq('id', promotionId)
      .abortSignal(signal).maybeSingle().overrideTypes<PromotionRow,{merge:false}>();
    if (error) throw error;
    const promotion = data && localize(data, languageId);
    return promotion?.titulo.trim() ? promotion : null;
  }

  async listAdmin(): Promise<AdminPromotion[]> {
    const {data, error} = await this.client.from('promociones').select(`${columns},publicada`)
      .order('id',{ascending:false}).overrideTypes<(PromotionRow & {publicada:boolean})[],{merge:false}>();
    if (error) throw error;
    return (data ?? []).map(row => ({...localize(row, spanishId), publicada:row.publicada}));
  }

  async save(draft: PromotionDraft, id: number|null): Promise<number> {
    const {data, error} = await this.client.rpc('guardar_promocion', {p_id:id, p_datos:draft});
    if (error) throw error;
    return Number(data);
  }
}

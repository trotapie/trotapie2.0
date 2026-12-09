export const PROMOTION_CATEGORIES = [
  {value:'hoteles', label:'Hoteles'},
  {value:'vuelos', label:'Vuelos'},
  {value:'tours', label:'Tours y actividades'},
  {value:'parques', label:'Parques'},
  {value:'circuitos', label:'Circuitos'},
  {value:'cruceros', label:'Cruceros'},
  {value:'fechas_especiales', label:'Fechas especiales'},
] as const;

export interface PromotionCopy {
  titulo: string;
  etiqueta: string;
  condiciones: string;
}

export interface PromotionDraft extends PromotionCopy {
  categoria: typeof PROMOTION_CATEGORIES[number]['value'] | '';
  imagen_principal: string;
  precio_promocional: number|null;
  precio_anterior: number|null;
  descuento_porcentaje: number|null;
  moneda: string;
  vigencia_desde: string;
  vigencia_hasta: string;
  viaje_desde: string;
  viaje_hasta: string;
  publicada: boolean;
}

export type PublicPromotion = Omit<PromotionDraft,'publicada'> & {id:number};
export type AdminPromotion = PromotionDraft & {id:number};

export function promotionValidation(draft: PromotionDraft): string {
  if (!draft.titulo.trim() || !draft.categoria || !draft.imagen_principal.trim())
    return 'Captura el título, la categoría y la imagen.';
  if (!URL.canParse(draft.imagen_principal) || !/^https?:\/\//i.test(draft.imagen_principal))
    return 'Usa una URL http o https para la imagen.';
  if (!draft.vigencia_desde || !draft.vigencia_hasta || !draft.viaje_desde || !draft.viaje_hasta ||
      draft.vigencia_desde > draft.vigencia_hasta || draft.viaje_desde > draft.viaje_hasta)
    return 'Captura la vigencia y las fechas de viaje con sus fechas de inicio y fin en orden.';
  const {precio_promocional:price, precio_anterior:original, descuento_porcentaje:discount} = draft;
  if (price === null && discount === null) return 'Captura el precio promocional o el porcentaje de descuento.';
  if ((price !== null && (!Number.isFinite(price) || price < 0 || price > 9999999999.99)) ||
      (original !== null && (!Number.isFinite(original) || original < 0 || original > 9999999999.99)) ||
      (discount !== null && (!Number.isFinite(discount) || discount < 0.01 || discount > 100)))
    return 'Revisa los precios y el porcentaje de descuento.';
  if (price !== null && original !== null && original <= price)
    return 'El precio anterior debe ser mayor que el precio promocional.';
  if (!/^[A-Z]{3}$/.test(draft.moneda)) return 'Captura una moneda de tres letras, por ejemplo MXN.';
  return '';
}

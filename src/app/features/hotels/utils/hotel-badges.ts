import type {HotelRegimeDetails} from '../../../data/utils/hotel-regime-details';

export interface HotelBadge {
  label: string;
  icon: string;
}

const CONCEPT_BADGES = [
  {key: 'solo_adultos', es: 'Solo adultos', en: 'Adults only'},
  {key: 'proxima_apertura', es: 'Próxima apertura', en: 'Opening soon'},
];

export function hotelBadges(hotel: Record<string, unknown>, text: (es: string, en: string) => string): HotelBadge[] {
  const badges: HotelBadge[] = [];
  const regimes = hotel['regimenes'] as HotelRegimeDetails[] | undefined;
  for (const regime of regimes ?? []) {
    if (regime.icono_svg?.trim()) badges.push({label: regime.descripcion, icon: regime.icono_svg});
  }
  const concepts = hotel['conceptos_publicos'] as
    {concepto_clave: string; concepto?: {icono?: string | null} | null}[] | undefined;
  for (const {key, es, en} of CONCEPT_BADGES) {
    const icon = concepts?.find(item => item.concepto_clave === key)?.concepto?.icono;
    if (icon?.trim()) badges.push({label: text(es, en), icon});
  }
  return badges;
}

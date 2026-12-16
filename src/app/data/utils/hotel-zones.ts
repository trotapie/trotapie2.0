export const HOTEL_ZONES_EMBED = 'zonas:hotel_zonas(zona_id,zona:catalogo_zonas(nombre,activa))';
export const HOTEL_ZONE_FILTER_EMBED = 'filtrar_zonas:hotel_zonas!inner(zona:catalogo_zonas!inner(nombre,activa))';

export function hotelZoneLabel(
  links: {zona?: {nombre: string; activa: boolean} | null}[] = []
) {
  return links.flatMap(({zona}) => zona?.activa ? [zona.nombre] : [])
    .sort((a, b) => a.localeCompare(b, 'es')).join(' · ');
}

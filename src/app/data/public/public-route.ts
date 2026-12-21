import {inject} from '@angular/core';
import {RedirectCommand, ResolveFn, Router} from '@angular/router';
import {ClientService} from '../../core/services/client.service';
import {hotelStatusColumnAvailable} from '../utils/hotel-catalog-filters';
import {publicSlugs} from './public-slugs';

type PublicPlace = {id: number; destination?: string; error?: string};

async function collect(fetchPage: (offset: number) => Promise<{id: number; name: string}[]>) {
  const rows = [];
  for (;;) {
    const page = await fetchPage(rows.length);
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

function destinations(backend: ClientService) {
  return backend.cache.get('public:destination-slugs', async () => {
    const rows = await collect(async offset => {
      const {data, error} = await backend.client.from('catalogo_destinos')
        .select('id,slug,nombre').eq('activo', true).order('id').range(offset, offset + 999);
      if (error) throw error;
      return data.map(row => ({id: row.id, name: row.slug || row.nombre}));
    });
    return publicSlugs(rows, 'destino');
  });
}

function hotels(backend: ClientService, destinationId: number) {
  return backend.cache.get(`public:hotel-slugs:${destinationId}`, async () => {
    const status = await hotelStatusColumnAvailable(backend.client);
    const rows = await collect(async offset => {
      let query = backend.client.from('hoteles').select('id,hotel_traducciones(nombre_hotel)')
        .eq('catalogo_destino_id', destinationId).eq('hotel_traducciones.idioma_id', 1)
        .order('id').range(offset, offset + 999);
      if (status) query = query.eq('activo', true);
      const {data, error} = await query;
      if (error) throw error;
      return data.map(row => ({id: row.id, name: row.hotel_traducciones[0]?.nombre_hotel || `hotel-${row.id}`}));
    });
    return publicSlugs(rows, 'hotel');
  });
}

export const publicPlace: ResolveFn<PublicPlace> = async route => {
  const backend = inject(ClientService);
  const router = inject(Router);
  const hotel = route.paramMap.get('hotel');
  let destination = route.paramMap.get('destination');
  const missing = {id: -1, error: hotel ? 'No encontramos ese hotel.' : 'No encontramos este destino.'};
  try {
    if (!destination) {
      if (!hotel || !/^[1-9]\d*$/.test(hotel)) return missing;
      const {data, error} = await backend.client.from('hoteles')
        .select('catalogo_destino_id').eq('id', hotel).maybeSingle();
      if (error) throw error;
      if (!data?.catalogo_destino_id) return missing;
      destination = String(data.catalogo_destino_id);
    }
    const place = (await destinations(backend)).find(row =>
      row.slug === destination || String(row.id) === destination);
    if (!place) return missing;
    const property = hotel ? (await hotels(backend, place.id)).find(row =>
      row.slug === hotel || String(row.id) === hotel) : undefined;
    if (hotel && !property) return {...missing, destination: place.slug};
    if (destination !== place.slug || (property && hotel !== property.slug) || route.queryParamMap.has('volver')) {
      const path = [route.data['mode'] === 'destino' ? '/destinos' : '/hoteles', place.slug];
      if (property) path.push(property.slug);
      const queryParams = {...route.queryParams};
      delete queryParams['volver'];
      return new RedirectCommand(router.createUrlTree(path, {queryParams, fragment: route.fragment ?? undefined}));
    }
    return {id: property?.id ?? place.id, destination: place.slug};
  } catch {
    return {id: -1, error: 'No pudimos cargar esta información.'};
  }
};

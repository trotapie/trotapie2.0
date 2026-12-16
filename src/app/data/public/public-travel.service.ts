import { Injectable, inject, Injector } from '@angular/core';
import { ClientService } from '../../core/services/client.service';
import { LanguageService } from '../../core/services/language.service';
import { Page, PAGE_SIZE, normalizeRecord, Row } from '../models/travel-record';
import { randomSample } from '../../core/utils/random-sample';
import {InternationalCountry} from '../models/international-geography';
import {filterHotelRegimes,HOTEL_PUBLIC_CONCEPTS_EMBED,HOTEL_REGIME_FILTER_EMBED,hotelStatusColumnAvailable} from '../utils/hotel-catalog-filters';
import {hotelRegimeDetails} from '../utils/hotel-regime-details';
import {hotelZoneLabel,HOTEL_ZONES_EMBED,HOTEL_ZONE_FILTER_EMBED} from '../utils/hotel-zones';
const PUBLIC_REGIME_COLUMNS = 'id,descripcion,icono_svg,traducciones:regimen_traducciones(idioma_id,descripcion)';
const HOTEL_COLUMNS =
  `id,estrellas,fondo,orden,ubicacion,${HOTEL_ZONES_EMBED},${HOTEL_PUBLIC_CONCEPTS_EMBED},` +
  'traducciones:hotel_traducciones(idioma_id,nombre_hotel,descripcion),' +
  `regimen_principal:regimen_id(${PUBLIC_REGIME_COLUMNS}),` +
  `regimenes:regimen_hotel(regimen:regimen_id(${PUBLIC_REGIME_COLUMNS})),` +
  'catalogoDestino:catalogo_destino_id!inner(id)';

export interface PublicHotelFilters {
  search: string;
  starsMin: number | null;
  starsMax: number | null;
  regimeIds: number[];
  zones: string[];
  adultsOnly: boolean;
  sort: 'recommended' | 'stars-desc' | 'stars-asc';
}

export interface DestinationExperiences {
  options: Array<{id:number;slug:string;nombre:string;iconSvg:string|null}>;
}

export const normalizeExperience = (value:string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export function emptyPublicHotelFilters(): PublicHotelFilters {
  return {search:'', starsMin:null, starsMax:null, regimeIds:[], zones:[], adultsOnly:false, sort:'recommended'};
}

@Injectable({ providedIn: 'root' })
export class PublicTravelService {
  backend = inject(ClientService);
  language = inject(LanguageService);
  private injector = inject(Injector);
  cached<T>(key: string, load: () => Promise<T>, ttl = 120_000, language = this.language.language()) {
    return this.backend.cache.get('public:' + language + ':' + key, load, ttl);
  }
  hotels = {
    infoHotel: async (id: number, lang: string) => {
      if(await this.hotelStatusAvailable()){
        const {data,error}=await this.backend.client.from('hoteles').select('id').eq('id',id).eq('activo',true).maybeSingle();
        if(error)throw error;
        if(!data)return null;
      }
      const { HotelesService } = await import('../queries/hoteles.service');
      return this.injector.get(HotelesService).infoHotel(id, lang);
    },
  };
  private hotelStatusAvailable(){return this.cached('hotel-status-column',()=>hotelStatusColumnAvailable(this.backend.client));}
  private readonly lastCopyPreview: Partial<Record<'hotel'|'destino', number>> = {};

  async randomCopyPreviewId(kind: 'hotel'|'destino'): Promise<number|null> {
    const table = kind === 'hotel' ? 'hoteles' : 'catalogo_destinos';
    const ids = await this.cached(`copy-preview-ids:${kind}`, async () => {
      const onlyActive = kind === 'destino' || await this.hotelStatusAvailable();
      const pool: number[] = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        let query = this.backend.client.from(table).select('id').order('id').range(offset, offset + batchSize - 1);
        if (onlyActive) query = query.eq('activo', true);
        const {data, error} = await query;
        if (error) throw error;
        pool.push(...data.map(row => row.id));
        if (data.length < batchSize) return pool;
      }
    }, 120_000, 'es');

    const candidates = ids.length > 1 ? ids.filter(id => id !== this.lastCopyPreview[kind]) : ids;
    const [id] = randomSample(candidates, 1);
    if (id === undefined) return null;
    this.lastCopyPreview[kind] = id;
    return id;
  }

  destinations = {
    obtenerDetalleDestino: async (id: number, lang: string) => {
      const { DestinosService } = await import('../queries/destinos.service');
      return this.injector.get(DestinosService).obtenerDetalleDestino(id, lang);
    },
  };
  circuits = {
    listCircuitosPublicos: async (lang: string) => {
      const { CircuitosService } = await import('../queries/circuitos.service');
      return this.injector.get(CircuitosService).listCircuitosPublicos(lang);
    },
    infoCircuito: async (id: number, lang: string) => {
      const { CircuitosService } = await import('../queries/circuitos.service');
      return this.injector.get(CircuitosService).infoCircuitoPublico(id, lang);
    },
  };
  coverImages() {
    return this.cached(
      'cover',
      async () => {
        const { data, error } = await this.backend.client
          .from('imagenes_fondo')
          .select(
            '*,traducciones:imagenes_fondo_traducciones(nombre_destino,idioma:idioma_id(codigo))',
          )
          .eq('activo', true)
          .order('id');
        if (error) throw error;
        return (data || []).map((r: any) => ({
          ...r,
          nombre_destino:
            r.traducciones?.find((t: any) => t.idioma?.codigo === this.language.language())
              ?.nombre_destino ||
            r.traducciones?.find((t: any) => t.idioma?.codigo === 'es')?.nombre_destino ||
            r.nombre_destino,
        }));
      },
      300_000,
    );
  }
  async publicDestinations(
    type: 'NACIONAL' | 'INTERNACIONAL' = 'NACIONAL',
    page = 0,
    search = '',
    experience: number | null = null,
    regionId:number|null=null,
    countryId:number|null=null,
  ): Promise<Page> {
    return this.cached(`destinations:${type}:${page}:${search}:${experience}:${regionId}:${countryId}`, async () => {
      let query = this.backend.client
        .from(
          type === 'NACIONAL'
            ? 'v_catalogo_nacionales_destinos_admin'
            : 'v_catalogo_internacional_destinos_admin',
        )
        .select(
          'destino_id,destino_nombre,division_area_nombre,pais_nombre,tipo_turistico_nombre,imagen_destino,activo',
          { count: 'exact' },
        )
        .eq('activo', true)
        .order('destino_prioridad', { ascending: true, nullsFirst: false })
        .order('destino_orden', { ascending: true, nullsFirst: false })
        .order('destino_nombre')
        .order('destino_id');
      if (search.trim())
        query = query.ilike('destino_nombre', `%${search.replace(/[%_,]/g, '').trim()}%`);
      if (experience) query = query.eq('tipo_turistico_id', experience);
      if(type==='INTERNACIONAL'){if(regionId)query=query.eq('region_id',regionId);if(countryId)query=query.eq('pais_id',countryId);}
      const { data, error, count } = await query.range(
        page * PAGE_SIZE,
        (page + 1) * PAGE_SIZE - 1,
      );
      if (error) throw error;
      const rows = data ?? [];
      const phrases = new Map<number, string>();
      if (rows.length) {
        const result = await this.backend.client.from('catalogo_destinos')
          .select('id,frase_corta').eq('activo', true).in('id', rows.map(row => row.destino_id));
        if (result.error) throw result.error;
        for (const row of result.data ?? []) {
          if (row.frase_corta) phrases.set(row.id, row.frase_corta);
        }
      }
      return {
        items: rows.map(row => ({
          ...normalizeRecord({...row, frase_corta: phrases.get(row.destino_id)}, 'destinos'),
          status: '',
        })),
        total: count || 0,
        page,
      };
    });
  }
  async internationalGeography():Promise<InternationalCountry[]> {
    return this.cached('international-geography',async()=>{
      const countries=new Map<number,InternationalCountry>();
      for(let offset=0;;offset+=500){
        const {data,error}=await this.backend.client.from('v_catalogo_internacional_destinos_admin').select('destino_id,pais_id,pais_nombre,region_id,region_nombre').eq('activo',true).order('destino_id').range(offset,offset+499);
        if(error)throw error;
        for(const row of data||[]){if(row.pais_id&&row.region_id)countries.set(Number(row.pais_id),{id:Number(row.pais_id),name:String(row.pais_nombre),regionId:Number(row.region_id),regionName:String(row.region_nombre)});}
        if((data?.length||0)<500)break;
      }
      return [...countries.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
    },300_000);
  }
  async destinationExperiences(): Promise<DestinationExperiences> {
    return this.cached('public-experience-options', async () => {
      const {data,error} = await this.backend.client.from('catalogo_tipos_turisticos')
        .select('id,slug,nombre,icono_svg').eq('activo',true).order('orden').order('id');
      if (error) throw error;
      return {
        options: (data ?? []).map(item => ({
          id: Number(item.id), slug: item.slug, nombre: item.nombre, iconSvg: item.icono_svg ?? null,
        })),
      };
    });
  }
  async experienceId(slug:string): Promise<number|null> {
    const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,'-');
    const wanted=normalize(slug);
    const aliases=wanted==='playas'?['playa','playas']: [wanted];
    const {options}=await this.destinationExperiences();
    const item=options.find(option=>aliases.includes(normalize(option.slug))||aliases.includes(normalize(option.nombre)));
    return item?.id ?? null;
  }
  async hotelRegimeOptions(){return this.cached('hotel-regime-options',async()=>{const [result,languageId]=await Promise.all([this.backend.client.from('regimen').select('id,descripcion,traducciones:regimen_traducciones(idioma_id,descripcion)'),this.hotelLanguageId()]);if(result.error)throw result.error;return (result.data||[]).map((item:any)=>({value:Number(item.id),label:item.traducciones?.find((t:any)=>t.idioma_id===languageId)?.descripcion||item.traducciones?.find((t:any)=>t.idioma_id===1)?.descripcion||item.descripcion})).filter(item=>item.label);});}

  hotelZones(destinationId: number) {
    return this.cached('hotel-zones:' + destinationId, async () => {
      const {data, error} = await this.backend.client.rpc('zonas_hoteles_publicos', {p_destino_id: destinationId});
      if (error) throw error;
      return ((data ?? []) as {zona: string}[]).map(({zona}) => zona);
    });
  }

  async hotelPage(id: number, page = 0, pageSize = 10, filters = emptyPublicHotelFilters()): Promise<Page> {
    return this.cached('hotels:' + id + ':' + page + ':' + pageSize + ':' + JSON.stringify(filters), async () => {
      const languageId=await this.hotelLanguageId();
      const columns=filters.search.trim()?HOTEL_COLUMNS.replace('traducciones:hotel_traducciones(', 'traducciones:hotel_traducciones!inner('):HOTEL_COLUMNS;
      const filtersEmbed = (filters.regimeIds.length ? HOTEL_REGIME_FILTER_EMBED : '') +
        (filters.adultsOnly ? ',adultos:hotel_conceptos_publicos!inner()' : '') +
        (filters.zones.length ? `,${HOTEL_ZONE_FILTER_EMBED}` : '');
      let query=this.backend.client.from('hoteles').select(columns+filtersEmbed,{count:'exact'}).eq('catalogo_destino_id',id);
      if(await this.hotelStatusAvailable())query=query.eq('activo',true);
      if(filters.search.trim())query=query.ilike('traducciones.nombre_hotel','%'+filters.search.replace(/[%_,]/g,'').trim()+'%').eq('traducciones.idioma_id',languageId);
      if(filters.starsMin!==null)query=query.gte('estrellas',filters.starsMin);
      if(filters.starsMax!==null)query=query.lte('estrellas',filters.starsMax);
      if (filters.zones.length) {
        const zones = filters.zones.map(zone => `"${zone.replace(/["\\]/g, '\\$&')}"`);
        query = query.eq('filtrar_zonas.zona.activa', true)
          .filter('filtrar_zonas.zona.nombre', 'in', `(${zones.join(',')})`);
      }
      if (filters.adultsOnly) query = query.eq('adultos.concepto_clave', 'solo_adultos');
      query=filterHotelRegimes(query,filters.regimeIds);
      if (filters.sort !== 'recommended') {
        query = query.order('estrellas', {ascending: filters.sort === 'stars-asc', nullsFirst: false});
      }
      const result=await query.order('orden').order('id').range(page*pageSize,(page+1)*pageSize-1);
      if (result.error) throw result.error;
      return {
        items: this.normalizeHotels(result.data || [], languageId),
        total: result.count || 0,
        page,
      };
    });
  }

  /** Cache the small ID pool; retrieve translated details for just the four chosen hotels. */
  async featuredHotels(destinationId: number, language = this.language.language()): Promise<Page> {
    const statusAvailable=await this.hotelStatusAvailable();
    const ids = await this.backend.cache.get(
      'public:hotel-ids:' + destinationId,
      async () => {
        const pool: number[] = [];
        const batchSize = 1000;
        for (let from = 0; ; from += batchSize) {
          let query = this.backend.client
            .from('hoteles')
            .select('id', { count: 'exact' })
            .eq('catalogo_destino_id', destinationId)
            .order('id')
            .range(from, from + batchSize - 1);
          if(statusAvailable)query=query.eq('activo',true);
          const result=await query;
          if (result.error) throw result.error;
          pool.push(...(result.data || []).map((row) => Number(row.id)));
          if (!result.data?.length || pool.length >= (result.count ?? pool.length)) break;
        }
        return pool;
      },
      120_000,
    );
    const selected = randomSample(ids, 4);
    if (!selected.length) return { items: [], total: 0, page: 0 };
    let detailsQuery=this.backend.client
        .from('hoteles')
        .select(HOTEL_COLUMNS)
        .eq('catalogo_destino_id', destinationId)
        .in('id', selected);
    if(statusAvailable)detailsQuery=detailsQuery.eq('activo',true);
    const [result, languageId] = await Promise.all([
      detailsQuery,
      this.hotelLanguageId(language),
    ]);
    if (result.error) throw result.error;
    const records = new Map(
      this.normalizeHotels(result.data || [], languageId).map((record) => [
        Number(record.id),
        record,
      ]),
    );
    return {
      items: selected.flatMap((id) => (records.get(id) ? [records.get(id)!] : [])),
      total: ids.length,
      page: 0,
    };
  }

  private hotelLanguageId(language = this.language.language()) {
    return this.cached(
      'language-id',
      async () => {
        if (language === 'es') return 1;
        const result = await this.backend.client
          .from('idiomas')
          .select('id')
          .eq('codigo', language)
          .maybeSingle();
        if (result.error) throw result.error;
        return result.data?.id || 1;
      },
      300_000,
      language,
    );
  }

  private normalizeHotels(rows: Row[], languageId: number) {
    return rows.map((row) => {
      const translation =
        row['traducciones']?.find((t: Row) => t['idioma_id'] === languageId) ||
        row['traducciones']?.find((t: Row) => t['idioma_id'] === 1);
      const record = normalizeRecord(
        {
          ...row,
          nombre_hotel: translation?.nombre_hotel,
          descripcion: translation?.descripcion,
          regimenes: hotelRegimeDetails(row['regimen_principal'] ?? null,
            (row['regimenes'] ?? []).map((item: Row) => item['regimen'] ?? null), languageId),
        },
        'hoteles',
      );
      return {...record, subtitle: hotelZoneLabel(row['zonas'])};
    });
  }
}


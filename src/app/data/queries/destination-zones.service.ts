import {inject, Injectable} from '@angular/core';
import {ClientService} from '../../core/services/client.service';

export interface Zone {
  id: number;
  nombre: string;
  activa: boolean;
}
export type Vertex = [number, number];
export type ZoneShape = {color: string; contorno: Vertex[] | null};
export type ZoneSummary = Zone & ZoneShape & {hoteles: number};
export interface ZoneHotel {
  id: number;
  nombre: string;
  activo: boolean;
  zona_ids: number[];
  ubicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  automaticas: number[];
}
export type ZoneChange = {id: number; asociar: boolean};
export type ZoneDraft = ZoneShape & {id?: number; nombre:string; activa:boolean; cambios:ZoneChange[]};
export interface ZoneImpact {
  firma:string;
  cambios:{id:number; nombre:string; zona:string; asociar:boolean}[];
  conservadas:number;
  pendientes:string[];
  recuperados:{nombre:string}[];
}

@Injectable({providedIn: 'root'})
export class DestinationZonesService {
  private backend = inject(ClientService);

  async list(destination: number): Promise<ZoneSummary[]> {
    const {data, error} = await this.backend.client.rpc('mapa_zonas_admin', {p_destino_id: destination});
    if (error) throw error;
    return data ?? [];
  }

  async options(destination: number): Promise<(Zone & ZoneShape)[]> {
    const {data, error} = await this.backend.client.from('catalogo_zonas')
      .select('id,nombre,activa,color,contorno').eq('catalogo_destino_id', destination).order('nombre');
    if (error) throw error;
    return data ?? [];
  }

  async hotels(destination: number): Promise<ZoneHotel[]> {
    const {data, error} = await this.backend.client.rpc('hoteles_para_zona_admin', {p_destino_id: destination});
    if (error) throw error;
    return data ?? [];
  }

  async destination(id:number) {
    const [catalog,detail]=await Promise.all([
      this.backend.client.from('catalogo_destinos').select('nombre').eq('id',id).single(),
      this.backend.client.from('detalles_destinos').select('ubicacion').eq('catalogo_destino_id',id).maybeSingle()
    ]);
    return {name:String(catalog.data?.nombre??''),location:String(detail.data?.ubicacion??'')};
  }

  async review(destination:number, zone:ZoneDraft|null):Promise<ZoneImpact>;
  async review(destination:number, zone:ZoneDraft|null, signature:string):Promise<Zone>;
  async review(destination:number, zone:ZoneDraft|null, signature?:string) {
    const {data,error}=await this.backend.client.rpc('revisar_zonas_admin',{
      p_destino_id:destination,p_zona:zone,p_firma:signature??null
    });
    if(error) throw new Error(error.code==='23505'?'Ya existe una zona con ese nombre en este destino.':
      error.code==='P0001'?error.message:'No se pudieron procesar las zonas. Vuelve a intentarlo.');
    if(signature) this.backend.cache.clear();
    return data;
  }

  async create(destination:number,nombre:string):Promise<Zone> {
    const {data,error}=await this.backend.client.rpc('guardar_zona_hoteles_admin',{
      p_destino_id:destination,p_zona_id:null,p_nombre:nombre,p_activa:true,p_cambios:[]
    });
    if (error) throw new Error(error.code === '23505'
      ? 'Ya existe una zona con ese nombre en este destino.'
      : error.code === 'P0001' ? error.message : 'No se pudo guardar la zona.');
    this.backend.cache.clear();
    return data;
  }

  async remove(destination: number, id: number) {
    const {error} = await this.backend.client.from('catalogo_zonas').delete()
      .eq('catalogo_destino_id', destination).eq('id', id).select('id').single();
    if (error) throw new Error(['23503', '23001'].includes(error.code)
      ? 'No se pudo quitar la zona de sus hoteles.' : 'No se pudo eliminar la zona.');
    this.backend.cache.clear();
  }
}

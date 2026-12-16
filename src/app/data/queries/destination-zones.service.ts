import {inject, Injectable} from '@angular/core';
import {ClientService} from '../../core/services/client.service';

export interface Zone {
  id: number;
  nombre: string;
  activa: boolean;
}
export type ZoneSummary = Zone & {hoteles: number};
export interface ZoneHotel {
  id: number;
  nombre: string;
  activo: boolean;
  zona_ids: number[];
}
export type ZoneChange = {id: number; asociar: boolean};

@Injectable({providedIn: 'root'})
export class DestinationZonesService {
  private backend = inject(ClientService);

  async list(destination: number): Promise<ZoneSummary[]> {
    const {data, error} = await this.backend.client.rpc('zonas_destino_admin', {p_destino_id: destination});
    if (error) throw error;
    return data ?? [];
  }

  async options(destination: number): Promise<Zone[]> {
    const {data, error} = await this.backend.client.from('catalogo_zonas')
      .select('id,nombre,activa').eq('catalogo_destino_id', destination).order('nombre');
    if (error) throw error;
    return data ?? [];
  }

  async hotels(destination: number): Promise<ZoneHotel[]> {
    const {data, error} = await this.backend.client.rpc('hoteles_para_zona_admin', {p_destino_id: destination});
    if (error) throw error;
    return data ?? [];
  }

  async save(destination: number, id: number | undefined, nombre: string, activa: boolean, changes: ZoneChange[]): Promise<Zone> {
    const {data, error} = await this.backend.client.rpc('guardar_zona_hoteles_admin', {
      p_destino_id: destination, p_zona_id: id ?? null, p_nombre: nombre.trim().replace(/\s+/g, ' '),
      p_activa: activa, p_cambios: changes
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

import {Injectable,inject} from '@angular/core';
import {ClientService} from '../../../core/services/client.service';
import {QuoteRoomLimits} from '../models/room';

export interface QuoteSettings extends QuoteRoomLimits {
  whatsAppHours: string;
}

@Injectable({providedIn:'root'})
export class QuoteSettingsService {
   private backend=inject(ClientService);
   async save(settings:QuoteSettings,previous:QuoteSettings):Promise<QuoteSettings>{
     if(![settings.maxRooms,settings.maxPeoplePerRoom].every(value=>Number.isInteger(value)&&value>=1&&value<=2147483647))throw new Error('Los límites deben ser números enteros mayores que cero y no superar 2147483647.');
     const hours=settings.whatsAppHours.trim();
     if(hours.length>300)throw new Error('El horario de WhatsApp no puede superar 300 caracteres.');
     const update={
       ...(settings.maxRooms!==previous.maxRooms?{max_habitaciones:settings.maxRooms}:{}),
       ...(settings.maxPeoplePerRoom!==previous.maxPeoplePerRoom?{max_personas_por_habitacion:settings.maxPeoplePerRoom}:{}),
       ...(hours!==previous.whatsAppHours?{horario_whatsapp:hours||null}:{}),
     };
     if(!Object.keys(update).length)return previous;
     const {data,error}=await this.backend.client.from('configuracion_cotizaciones').update(update).eq('id',1).select('max_habitaciones,max_personas_por_habitacion,horario_whatsapp').single();
     if(error||!data)throw new Error('No pudimos guardar la configuración. Verifica tu acceso de administrador y la configuración de Supabase.');
     return {maxRooms:data.max_habitaciones,maxPeoplePerRoom:data.max_personas_por_habitacion,whatsAppHours:data.horario_whatsapp?.trim()??''};
   }
   async load():Promise<QuoteSettings>{
     const {data,error}=await this.backend.client.from('configuracion_cotizaciones').select('max_habitaciones,max_personas_por_habitacion,horario_whatsapp').eq('id',1).single();
    if(error)throw new Error('No pudimos cargar los límites de habitaciones. Revisa la configuración de cotizaciones en la base de datos.');
    if(!Number.isInteger(data.max_habitaciones)||data.max_habitaciones<1||!Number.isInteger(data.max_personas_por_habitacion)||data.max_personas_por_habitacion<1)throw new Error('La configuración de habitaciones no es válida.');
     return {maxRooms:data.max_habitaciones,maxPeoplePerRoom:data.max_personas_por_habitacion,whatsAppHours:data.horario_whatsapp?.trim()??''};
  }
}

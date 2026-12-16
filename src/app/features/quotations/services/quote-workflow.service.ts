import {Injectable,inject} from '@angular/core';import {TravelDataService,Row} from '../../../data/facades/travel-data.service';import {Room,nights,roomDescription,validRooms} from '../models/room';
import {validRoomConfiguration,reconcileRoom} from '../models/room-configuration';
import {QuoteSettingsService} from './quote-settings.service';
export const QUOTE_WHATSAPP_PATTERN = '[0-9]{10}';
export interface QuoteDraft {name:string;treatmentId?:number|null;email:string;phone:string;start:string;end:string;destinationId:number;destinationName:string;rooms:Room[];recommendedDistribution?:boolean;notes:string;hotels:Array<{id:number;name:string;regimeId:number|null;price:number|null}>;multiple:boolean;employeeId:number|null;language:string;}
@Injectable({providedIn:'root'})
export class QuoteWorkflowService {
 data=inject(TravelDataService);
 settings=inject(QuoteSettingsService);
  async create(draft:QuoteDraft,publicRequest=false){
   if(!publicRequest&&!this.data.auth.hasPermission('cotizaciones.create'))throw new Error('Tu rol no permite crear cotizaciones.');
    if((publicRequest&&draft.multiple)||(!draft.multiple&&draft.hotels.length!==1))throw new Error('Selecciona un solo hotel para tu solicitud.');
    if(!draft.multiple&&!new RegExp(`^${QUOTE_WHATSAPP_PATTERN}$`).test(draft.phone))throw new Error('Ingresa un número de WhatsApp de 10 dígitos.');
  if(!draft.name.trim()||!draft.phone.trim()||!nights(draft.start,draft.end)||!validRooms(draft.rooms)||!draft.hotels.length)throw new Error('Revisa los datos del cliente, las fechas, las habitaciones y el hotel.');
   const limits=await this.settings.load();
   if(!validRooms(draft.rooms,limits))throw new Error(`Se permiten hasta ${limits.maxRooms} habitaciones y ${limits.maxPeoplePerRoom} personas por habitación, entre adultos y menores.`);
     const requireRoomType=draft.multiple || draft.recommendedDistribution!==true;
    const types=requireRoomType || draft.rooms.some(room=>room.roomTypeId!=null)
      ? await this.data.catalogs.obtenerTiposHabitacionCamas(draft.language) : [];
    const rooms=draft.rooms.map(room=>{
      if(!validRoomConfiguration(room,types,requireRoomType))throw new Error('Selecciona un tipo de habitación con capacidad suficiente y revisa las camas elegidas, si las indicaste.');
    return reconcileRoom(room,types);
  });
  draft={...draft,rooms};
 await Promise.all(draft.hotels.map(async hotel=>{
   const configured=await this.data.hotels.obtenerRegimenesCotizacionHotel(hotel.id,draft.language);
   if(configured.length && hotel.regimeId===null)throw new Error(`Selecciona un régimen de alojamiento para ${hotel.name}.`);
   if(hotel.regimeId!==null && !configured.some(regime=>regime.id===hotel.regimeId))throw new Error(`El régimen seleccionado no está configurado para ${hotel.name}. Revisa la selección antes de enviar.`);
 }));
   const {employeeId}=draft;
    if(employeeId===null && !publicRequest)throw new Error('Selecciona un asesor para esta solicitud.');
    if(!publicRequest&&!draft.multiple&&employeeId!==this.data.auth.identity()?.employeeId)throw new Error('Tu cuenta no tiene un asesor activo habilitado para cotizar.');
   if(employeeId!==null){
     const advisors=await this.data.employees.asesoresCotizacion();
     if(advisors.error)throw advisors.error;
     if(!advisors.data?.some((employee:{id:number})=>employee.id===employeeId))throw new Error('El asesor seleccionado ya no está disponible. Selecciona un asesor activo y habilitado para cotizaciones.');
   }
   const stay={fecha_entrada:draft.start,fecha_salida:draft.end,habitaciones:{...roomDescription(draft.rooms),distribucion:draft.rooms.map(room=>({adultos:room.adults,menores:room.children}))},peticiones_especiales:draft.notes.trim()||null};
   if(publicRequest){
     const id=await this.data.quotes.registrarSolicitudPublica({
       ...stay,nombre:draft.name.trim(),telefono:draft.phone,correo:draft.email.trim()||null,
       hotel_id:draft.hotels[0].id,empleado_id:employeeId,regimen_id:draft.hotels[0].regimeId,idioma:draft.language,
     });
     this.data.invalidate();
     return {id};
   }
    const treatment=draft.multiple || draft.treatmentId!=null ? {tratamiento_id:draft.treatmentId??null} : {};
    const client=await this.data.legacy.upsertCliente({nombre:draft.name.trim(),nombre_completo:draft.name.trim(),...treatment,email:draft.email.trim()||null,telefono:draft.phone.trim(),recibir_ofertas:false});
   const common={...stay,cliente_id:client.id,noches:nights(draft.start,draft.end)};
 let result:any;
  if(draft.multiple && employeeId!==null)result=await this.data.legacy.guardarCotizacionMultiple({...common,empleado_id:employeeId,nombre_persona:draft.name.trim(),correo:draft.email.trim()||null,telefono:draft.phone.trim(),destino_id:draft.destinationId,total_personas:draft.rooms.reduce((n,r)=>n+r.adults+r.children,0),total_habitaciones:draft.rooms.length,estatus_clave:'pendiente',hoteles:draft.hotels.map((h,i)=>({hotel_id:h.id,hotel_nombre:h.name,regimen_id:h.regimeId,destino_id:null,catalogo_destino_id:draft.destinationId,destino_nombre:draft.destinationName,orden:i+1,es_principal:i===0,precio:h.price}))});
  else result=await this.data.legacy.crearSolicitudCotizacion({...common,empleado_id:employeeId,hotel_id:draft.hotels[0].id,regimen_id:draft.hotels[0].regimeId,idioma:draft.language,recibir_ofertas:false});
 if(!result?.public_id)throw new Error('La solicitud se registró, pero no pudimos recuperar su enlace. Consulta el listado antes de volver a crearla.');
 this.data.invalidate();return result;
 }
}

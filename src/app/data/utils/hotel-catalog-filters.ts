export interface HotelExtraFilters {regimeIds?:number[];stars?:number|null;sort?:string;}

export const HOTEL_REGIME_FILTER_EMBED = ',regimeMatches:regimen_hotel()';
export const HOTEL_PUBLIC_CONCEPTS_EMBED =
  'conceptos_publicos:hotel_conceptos_publicos(concepto_clave,concepto:conceptos!hotel_conceptos_publicos_concepto_clave_fkey(icono))';

export function hotelRegimeIds(values:unknown):number[]{
  if(!Array.isArray(values))return [];
  return [...new Set(values.map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))].sort((a,b)=>a-b);
}

export function filterHotelRegimes<T extends {in(column:string,values:number[]):T;or(filters:string):T}>(query:T,ids:number[]):T{
  if(!ids.length)return query;
  return query.in('regimeMatches.regimen_id',ids)
    .or(`regimen_id.in.(${ids.join(',')}),regimeMatches.not.is.null`);
}

export function hasHotelDestination(destinationId:number|undefined):boolean{return Number.isSafeInteger(destinationId)&&Number(destinationId)>0;}

export function hotelCatalogFilters<T extends {ilike(column:string,value:string):T;eq(column:string,value:string|number|boolean):T}>(query:T,search:string,destinationId:number|undefined,status:string,statusAvailable:boolean):T {
  if(search.trim())query=query.ilike('nombre_hotel',`%${search.replace(/[%_,]/g,'').trim()}%`);
  if(destinationId)query=query.eq('catalogo_destino_id_resuelto',destinationId);
  if(statusAvailable&&status)query=query.eq('activo',status==='activo');
  return query;
}

export async function hotelStatusColumnAvailable(client:{from(table:string):any}):Promise<boolean>{
  const {error}=await client.from('hoteles').select('activo').limit(0);
  if(error&&['42703','PGRST204'].includes(error.code))return false;
  if(error)throw error;
  return true;
}

export async function activeHotelDestinationOptions(loadPage:(page:number)=>Promise<{items:{id:string;title:string;raw:{activo?:boolean}}[];total:number}>){
  const options:{value:number;label:string}[]=[];
  let read=0;
  for(let page=0;;page++){
    const result=await loadPage(page);
    for(const row of result.items)if(row.raw.activo===true)options.push({value:Number(row.id),label:row.title});
    read+=result.items.length;
    if(!result.items.length||read>=result.total)break;
  }
  return options.sort((a,b)=>a.label.localeCompare(b.label,'es'));
}

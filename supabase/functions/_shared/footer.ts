export const SOCIALS = [
  {name:'X', key:'x', url:'https://x.com/trotapie'},
  {name:'YouTube', key:'youtube', url:'https://youtube.com/@trotapie'},
  {name:'Instagram', key:'instagram', url:'https://instagram.com/trotapie'},
  {name:'Facebook', key:'facebook', url:'https://facebook.com/trotapie'},
  {name:'TikTok', key:'tiktok', url:'https://www.tiktok.com/@trotapie'},
] as const;

export const FOOTER_DEFAULTS = {
  brand:'Trotapie', description:'Tu agencia de viajes con asesor',
  contact:'Habla con un asesor', phone:'', email:'', hours:'', rnt:'',
  popular:'Hoteles populares', terms:'',
  x:SOCIALS[0].url as string, youtube:SOCIALS[1].url as string,
  instagram:SOCIALS[2].url as string, facebook:SOCIALS[3].url as string, tiktok:SOCIALS[4].url as string,
  showBrand:true, showContact:true, showPopular:true,
  mode:'automatic' as 'automatic'|'manual'|'mixed',
  rotation:'session' as 'session'|'daily'|'visit',
  count:4, pinned:[] as number[], pool:[] as number[],
};
export type FooterConfig = typeof FOOTER_DEFAULTS;
export const translatedFields = ['description','contact','hours','popular'] as const;
export type Destination = {id:number; nombre:string};
export type FooterRow = {version:number; config:Partial<FooterConfig>; translations:Record<string,Record<string,string>>; privacy_path:string};
export async function pdfError(file:Blob){
  if(file.size>5*1024*1024)return 'El aviso de privacidad debe pesar como máximo 5 MB.';
  const header=await file.slice(0,5).text();
  const end=await file.slice(-1024).text();
  return header==='%PDF-'&&end.includes('%%EOF')?'':'Selecciona un documento PDF válido.';
}
export type FooterView = {config:FooterConfig; destinations:Destination[]};

export function validLink(value:string){
  if(value==='')return true;
  if(!/^https?:\/\/[^\s\\]+$/i.test(value))return false;
  try{
    const url=new URL(value);
    return !!url.hostname && !url.username && !url.password;
  }catch{return false;}
}

export function footerError(value:FooterConfig):string {
  const urls = new Set<string>(['terms',...SOCIALS.map(s=>s.key)]);
  for(const key of Object.keys(FOOTER_DEFAULTS) as (keyof FooterConfig)[]){
    const field=value[key];
    if(typeof field!==typeof FOOTER_DEFAULTS[key])return 'Revisa los campos del footer.';
    if(typeof field==='string'){
      if(urls.has(key) && !validLink(field))return 'Usa enlaces completos que comiencen con https:// o http://.';
      if(field.length>(urls.has(key)?2048:300))return 'Un campo supera la longitud permitida.';
    }
  }
  if(value.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email))return 'Revisa el correo de contacto.';
  if(value.phone&&!/^(?=.*\d)[\d+(). -]+$/.test(value.phone))return 'Revisa el teléfono de contacto.';
  if(!['automatic','manual','mixed'].includes(value.mode)||!['visit','session','daily'].includes(value.rotation))return 'Revisa la selección de destinos.';
  if(!Number.isInteger(value.count)||value.count<1||value.count>12)return 'Elige entre 1 y 12 destinos.';
  for(const list of [value.pinned,value.pool]){
    if(!Array.isArray(list)||new Set(list).size!==list.length||list.some(id=>!Number.isSafeInteger(id)||id<=0))return 'Revisa los destinos seleccionados.';
  }
  if(value.showPopular&&value.mode!=='automatic'){
    if(!value.pinned.length)return 'Selecciona al menos un destino fijo.';
    if(value.pinned.length>value.count)return 'Aumenta la cantidad de destinos o quita destinos fijos.';
    if(value.mode==='mixed'&&value.pinned.length===value.count)return 'Deja al menos un lugar para la selección aleatoria.';
  }
  return '';
}

export function pickDestinations(config:FooterConfig, available:Destination[], seed:number){
  if(!config.showPopular)return [];
  const byId=new Map(available.map(d=>[d.id,d]));
  const fixed=config.mode==='automatic'?[]:config.pinned.flatMap(id=>byId.get(id)??[]);
  if(config.mode==='manual')return fixed.slice(0,config.count);
  const pool=[...byId.values()].filter(d=>!fixed.includes(d)&&(!config.pool.length||config.pool.includes(d.id)));
  // A seeded shuffle keeps the selection stable across routes within the rotation period.
  for(let i=pool.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor((seed/4294967296)*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return [...fixed,...pool].slice(0,config.count);
}

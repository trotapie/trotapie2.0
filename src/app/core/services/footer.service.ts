import {Injectable, inject, signal} from '@angular/core';
import {FunctionsHttpError} from '@supabase/supabase-js';
import {ClientService} from './client.service';
import {type Destination, type FooterConfig, type FooterRow} from '../../../../supabase/functions/_shared/footer';

@Injectable({providedIn:'root'})
export class FooterService {
  private backend=inject(ClientService);
  private client=this.backend.client;
  readonly privacyUrl=signal(this.backend.privacyNoticeUrl);
  private sessionSeed=Math.floor(Math.random()*2**32);

  constructor(){
    try{
      const key='trotapie-footer-seed';
      const stored=sessionStorage.getItem(key);
      if(stored!==null)this.sessionSeed=Number(stored);
      else sessionStorage.setItem(key,String(this.sessionSeed));
    }catch{ /* Keep the seed in memory if browser storage is blocked. */ }
  }
  seed(period:FooterConfig['rotation']){
    if(period==='daily')return Math.floor(Date.now()/86400000);
    return period==='session'?this.sessionSeed:Math.floor(Math.random()*2**32);
  }
  private apply(row:FooterRow){
    this.privacyUrl.set(this.client.storage.from('Public-docs').getPublicUrl(row.privacy_path).data.publicUrl);
    return row;
  }
  async load():Promise<FooterRow>{
    const {data,error}=await this.client.from('footer_publico').select('version,config,translations,privacy_path').eq('id',1).single();
    if(error)throw new Error('No pudimos cargar el footer.');
    return this.apply(data);
  }
  async destinations():Promise<Destination[]>{
    const {data,error}=await this.client.from('destinos_footer').select('id,nombre').order('nombre').order('id');
    if(error)throw new Error('No pudimos consultar los destinos con hoteles activos.');
    return data;
  }
  async save(version:number,config:FooterConfig,pdf:File|null){
    const payload={accion:'guardar_footer',version,config};
    const form=new FormData();
    if(pdf){
      form.set('pdf',pdf);
      form.set('payload',JSON.stringify(payload));
    }
    const {data,error}=await this.client.functions.invoke<FooterRow>('guardar-textos-cotizacion',{body:pdf?form:payload});
    if(error instanceof FunctionsHttpError){
      const body=await error.context.json().catch(()=>null);
      if(body?.error)throw new Error(body.error);
    }
    if(error||!data)throw new Error('No se pudo guardar el footer. Intenta nuevamente.');
    return this.apply(data);
  }
}

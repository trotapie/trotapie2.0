import { Component, computed, inject, input, output, signal } from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {Icon} from '../icon/icon';
import {RouterLink} from '@angular/router';
import {FooterService} from '../../../core/services/footer.service';
import {FOOTER_DEFAULTS, SOCIALS, pickDestinations, translatedFields, validLink, type FooterRow, type FooterView, type Destination} from '../../../../../supabase/functions/_shared/footer';
import { LanguageService } from '../../../core/services/language.service';
import { Dialog } from '../dialog/dialog';
import { Button } from '../button/button';

export type FooterSection='brand'|'contact'|'popular'|'legal'|'social';
@Component({selector:'tp-public-footer',imports:[Dialog,Button,RouterLink,NgTemplateOutlet,Icon],templateUrl:'./public-footer.html',styleUrl:'./public-footer.scss'})
export class PublicFooter {
  language = inject(LanguageService);
  private service=inject(FooterService);
  preview=input<FooterView>();
  editing=input<FooterSection|null>(null);
  selectSection=output<FooterSection>();
  readonly ready=signal(false);
  private row=signal<FooterRow|null>(null);
  private available=signal<Destination[]>([]);
  private selectionSeed=computed(()=>this.service.seed(this.row()?.config.rotation??'session'));
  readonly destinations=computed(()=>this.preview()?.destinations??pickDestinations(this.config(),this.available(),this.selectionSeed()));
  readonly config=computed(()=>{
    const draft=this.preview();
    if(draft)return draft.config;
    const row=this.row();
    const config={...FOOTER_DEFAULTS,...row?.config};
    const translated=row?.translations[this.language.language()];
    for(const key of translatedFields)config[key]=translated?.[key]??this.text(config[key]);
    return config;
  });
  ngOnInit(){
    if(this.preview())return;
    void this.service.load().then(row=>this.row.set(row),()=>this.row.set(null)).finally(()=>this.ready.set(true));
    void this.service.destinations().then(list=>this.available.set(list),()=>this.available.set([]));
  }
  text(es: string, en?: string) { return this.preview()?es:this.language.translateText(es, en); }
  hotelLabel(name:string){return this.text('Hoteles en {destino}').replace('{destino}',()=>name);}
  readonly year=new Date().getFullYear();
  readonly privacyUrl=this.service.privacyUrl;
  privacyOpen=signal(false);
  privacyLoading=signal(false);
  privacyAvailable=signal(false);
  async openPrivacy(){
    this.privacyOpen.set(true);
    this.privacyLoading.set(true);
    try{
      const response=await fetch(this.privacyUrl(),{method:'HEAD',signal:AbortSignal.timeout(10000)});
      this.privacyAvailable.set(response.ok);
    }catch{this.privacyAvailable.set(false);}
    finally{this.privacyLoading.set(false);}
  }
  readonly socials=computed(()=>SOCIALS.map(s=>({...s,url:this.config()[s.key]})).filter(s=>s.url&&validLink(s.url)));
}

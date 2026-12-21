import {Injectable, computed, inject, signal} from '@angular/core';
import {FooterService} from '../../../core/services/footer.service';
import {FOOTER_DEFAULTS, footerError, pickDestinations, pdfError, type Destination, type FooterConfig, type FooterRow} from '../../../../../supabase/functions/_shared/footer';

@Injectable()
export class FooterDraft {
  private service=inject(FooterService);
  readonly privacyUrl=this.service.privacyUrl;
  readonly saved=signal<FooterRow|null>(null);
  readonly config=signal<FooterConfig>(FOOTER_DEFAULTS);
  readonly destinations=signal<Destination[]>([]);
  readonly destinationsError=signal(false);
  readonly pdf=signal<File|null>(null);
  readonly checking=signal(false);
  readonly fileError=signal('');
  readonly error=signal('');
  private checkId=0;
  private rotation=computed(()=>this.config().rotation);
  private seed=computed(()=>this.service.seed(this.rotation()));
  readonly preview=computed(()=>({
    config:this.config(),destinations:pickDestinations(this.config(),this.destinations(),this.seed())
  }));
  readonly problem=computed(()=>this.fileError()||footerError(this.config()));
  readonly dirty=computed(()=>!!this.saved()&&(!!this.pdf()||
    JSON.stringify(this.config())!==JSON.stringify({...FOOTER_DEFAULTS,...this.saved()?.config})));

  async load(){
    if(this.dirty())return;
    try{
      const [row]=await Promise.all([this.service.load(),this.loadDestinations()]);
      this.saved.set(row);
      this.reset();
    }catch(error){this.error.set(error instanceof Error?error.message:'No pudimos consultar el footer.');}
  }
  async loadDestinations(){
    try{
      this.destinations.set(await this.service.destinations());
      this.destinationsError.set(false);
    }catch{this.destinationsError.set(true);}
  }
  reset(){
    this.config.set({...FOOTER_DEFAULTS,...this.saved()?.config});
    this.error.set('');
    this.clearFile();
  }
  change<K extends keyof FooterConfig>(key:K,value:FooterConfig[K]){
    this.config.update(old=>({...old,[key]:value}));
    this.error.set('');
  }
  clearFile(){
    this.checkId++;
    this.checking.set(false);
    this.fileError.set('');
    this.pdf.set(null);
  }
  async choose(file:File){
    this.clearFile();
    const check=this.checkId;
    this.checking.set(true);
    const message=await pdfError(file).catch(()=>'No pudimos leer el archivo.');
    if(check!==this.checkId)return;
    this.checking.set(false);
    this.fileError.set(message);
    if(!message)this.pdf.set(file);
  }
  async save(){
    this.error.set('');
    this.saved.set(await this.service.save(this.saved()!.version,this.config(),this.pdf()));
    this.reset();
  }
}

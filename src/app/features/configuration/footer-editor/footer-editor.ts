import {afterNextRender, Component, computed, ElementRef, inject, Injector, input, signal, viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {FOOTER_DEFAULTS, SOCIALS, validLink, footerError} from '../../../../../supabase/functions/_shared/footer';
import {FooterDraft} from './footer-draft';
import {PublicFooter, type FooterSection} from '../../../shared/components/public-footer/public-footer';
import {Icon} from '../../../shared/components/icon/icon';
import {Button} from '../../../shared/components/button/button';
import {TpSelectSearchComponent} from '../../../shared/components/tp-select-search/tp-select-search.component';
import {TpMultiselectComponent} from '../../../shared/components/tp-multiselect/tp-multiselect.component';

@Component({
  selector:'tp-footer-editor',imports:[FormsModule,PublicFooter,Button,Icon,TpSelectSearchComponent,TpMultiselectComponent],
  templateUrl:'./footer-editor.html',styleUrl:'./footer-editor.scss'
})
export class FooterEditor {
  readonly draft=inject(FooterDraft);
  readonly busy=input(false);
  readonly socials=SOCIALS;
  readonly validLink=validLink;
  readonly section=signal<FooterSection>('brand');
  readonly previewOnly=signal(false);
  readonly search=signal('');
  readonly counts=Array.from({length:12},(_,i)=>({value:i+1,label:String(i+1)}));
  readonly rotations=[
    {value:'session',label:'Por sesión'},
    {value:'daily',label:'Diaria'},
    {value:'visit',label:'Al cargar la página'},
  ];
  readonly fixedOptions=computed(()=>this.draft.destinations().map(d=>({value:d.id,label:d.nombre})));
  setFixed(values:number[]){
    // Conservar el orden manual al seleccionar todos los resultados de una búsqueda.
    const selected=new Set(values);
    const kept=this.draft.config().pinned.filter(id=>selected.delete(id));
    this.draft.change('pinned',[...kept,...selected]);
  }
  readonly names={brand:'Empresa',contact:'Contacto',popular:'Hoteles populares',legal:'Información legal',social:'Redes sociales'};
  readonly modes=[
    {key:'automatic',name:'Automática',hint:'Todos los destinos rotan.',icon:'refresh'},
    {key:'manual',name:'Manual',hint:'Tú eliges el orden y los destinos.',icon:'list-numbered'},
    {key:'mixed',name:'Mixta',hint:'Fija algunos y rota el resto.',icon:'pin'},
  ] as const;
  private readonly fields=viewChild.required<ElementRef<HTMLElement>>('fields');
  private readonly injector=inject(Injector);
  private readonly overview=viewChild.required<ElementRef<HTMLElement>>('overview');
  readonly filtered=computed(()=>{
    const normalize=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const query=normalize(this.search().trim());
    return this.draft.destinations().filter(d=>normalize(d.nombre).includes(query));
  });
  readonly problemSection=computed<FooterSection>(()=>{
    const {terms,phone,email}=this.draft.config();
    if(this.draft.fileError()||!validLink(terms))return 'legal';
    if(this.socials.some(s=>!validLink(this.draft.config()[s.key])))return 'social';
    if(footerError({...FOOTER_DEFAULTS,phone,email}))return 'contact';
    return 'popular';
  });
  select(section:FooterSection){
    this.section.set(section);
    this.previewOnly.set(false);
    afterNextRender(()=>{
      const area=this.fields().nativeElement;
      area.focus({preventScroll:true});
      const top=area.getBoundingClientRect().top;
      if(top>window.innerHeight*.55||top<120)area.scrollIntoView({block:'start'});
    },{injector:this.injector});
  }
  back(){
    const area=this.overview().nativeElement;
    area.scrollIntoView({block:'start'});
    area.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  readonly groups=[
    {key:'brand',toggle:'showBrand',fields:[['brand','Nombre de la empresa','Trotapie'],['description','Descripción','Describe tu agencia en una frase']]},
    {key:'contact',toggle:'showContact',fields:[['contact','Título','Habla con un asesor'],['phone','Teléfono','+52 55 1234 5678'],['email','Correo electrónico','contacto@ejemplo.com'],['hours','Horario de atención','Lunes a viernes de 9:00 a 18:00']]},
  ] as const;
  name(id:number){return this.draft.destinations().find(d=>d.id===id)?.nombre??`Destino no disponible (${id})`;}
  toggle(key:'pinned'|'pool',id:number){
    const list=this.draft.config()[key];
    this.draft.change(key,list.includes(id)?list.filter(item=>item!==id):[...list,id]);
  }
  move(index:number,delta:number){
    const list=[...this.draft.config().pinned];
    const next=index+delta;
    [list[index],list[next]]=[list[next],list[index]];
    this.draft.change('pinned',list);
  }
  choose(input:HTMLInputElement){
    const file=input.files?.[0];
    if(file)void this.draft.choose(file);
    input.value='';
  }
}

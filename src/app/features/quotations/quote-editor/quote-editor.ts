import {CopyContent, copyPlainText} from '../../../shared/components/text-editor-panel/copy-content';
import {QuoteSettingsService} from '../services/quote-settings.service';
import {effect} from '@angular/core';
import {QuoteCopyService} from '../services/quote-copy.service';
import {copyOverride, QUOTE_COPY, QUOTE_INDIVIDUAL_DEFAULTS, summaryGroup, type CopyBlock} from '../../../../../supabase/functions/_shared/quote-copy';
import {ThemeService} from '../../../core/services/theme.service';
import {quoteSummaryColors} from '../models/quote-summary-colors';
import {quoteAdminSegment} from '../models/quote-route';
import {agencyWhatsAppUrl} from '../models/quote-whatsapp';
import {formatQuoteStay} from '../models/quote-stay-dates';
import {FooterService} from '../../../core/services/footer.service';
import {DEFAULT_ROOM_LIMITS} from '../models/room';
import {allocatedRooms, hasAllocatedParty, type TravelParty} from '../models/traveler-distribution';
import {TravelerPicker} from '../components/traveler-picker/traveler-picker';
import {PublicNavigation} from '../../../shared/components/public-navigation/public-navigation';
import {RoomType,validRoomConfiguration} from '../models/room-configuration';
import {ChangeTracker} from '../../../core/utils/change-snapshot';
import {protectUnsavedChanges} from '../../../core/guards/unsaved-changes.guard';
import {TpSelectSearchComponent,TpSelectSearchOption} from '../../../shared/components/tp-select-search/tp-select-search.component';
import {DateRangeFilterComponent} from '../../../shared/components/date-range-filter/date-range-filter.component';
import {DateRangeFilterValue} from '../../../shared/components/date-range-filter/date-range-filter.model';
import {PAGE_SIZE} from '../../../data/models/travel-record';
 import {Component,inject,signal,computed,OnInit} from '@angular/core';import {RouterLink,ActivatedRoute} from '@angular/router';import {FormsModule} from '@angular/forms';import {TravelDataService,TravelRecord} from '../../../data/facades/travel-data.service';import {QUOTE_WHATSAPP_PATTERN,QuoteWorkflowService} from '../services/quote-workflow.service';import {nights,validRooms} from '../models/room';import {PageHeader} from '../../../shared/components/page-header/page-header';import {Field} from '../../../shared/components/field/field';import {Button} from '../../../shared/components/button/button';import {Icon} from '../../../shared/components/icon/icon';import {State} from '../../../shared/components/state/state';
 @Component({selector:'tp-quote-editor',imports: [CopyContent, PublicNavigation,TpSelectSearchComponent,DateRangeFilterComponent,RouterLink,FormsModule,PageHeader,Field,Button,Icon,State,TravelerPicker],templateUrl:'./quote-editor.html',styleUrl:'./quote-editor.scss'})
 export class QuoteEditor implements OnInit {
  readonly plainCopy = copyPlainText;
  savedQuoteSegment = signal('');
   protected readonly confirmationFolio = signal('');
  private stayRange: DateRangeFilterValue = {start:null,end:null};
  get stayDates(): DateRangeFilterValue { return this.stayRange; }
  set stayDates(value: DateRangeFilterValue) { this.stayRange=value || {start:null,end:null};this.start=value?.start || '';this.end=value?.end || ''; }
  settings=inject(QuoteSettingsService);
  roomLimits=signal({...DEFAULT_ROOM_LIMITS});
  limitsReady=signal(false);
  readonly party=signal<TravelParty>({adults:2,childAges:[],custom:null});
  readonly rooms=computed(()=>allocatedRooms(this.party(),this.roomLimits()));
  isAdultsOnly(hotel: TravelRecord): boolean {
    return hotel.raw['conceptos_publicos']?.some(
      (concept: {concepto_clave: string}) => concept.concepto_clave === 'solo_adultos'
    ) ?? false;
  }
  readonly adultsOnly = computed(() => this.selectedHotels().some(hotel => this.isAdultsOnly(hotel)));
  readonly hasChildConflict = computed(() => this.adultsOnly() && this.party().childAges.length > 0);
  readonly configuredRoomsValid=computed(()=>this.limitsReady()
    && (this.step() === 0 || !this.hasChildConflict())
    && hasAllocatedParty(this.party(),this.rooms())
    && validRooms(this.rooms(),this.roomLimits())
    && this.roomConfigurationValidity());
  text(es:string,params:Record<string,string|number>={}){
    return copyOverride(this.copy(),es) ?? this.data.language.formatText(es,params);
  }
  sharedText(es:string,fallback:string){
    return copyOverride(this.copy(),es) ?? this.data.language.formatText(fallback);
  }
   countText(count:number,singular:string,plural:string,label:string,inSummary=false){
     const key=count===1?singular:plural;
     const override=(inSummary ? this.summaryFields()?.[key] : undefined) ?? this.copy()['resumen']?.[key];
     if(override==='')return new Intl.NumberFormat(this.data.language.language()).format(count);
     return override ? `${new Intl.NumberFormat(this.data.language.language()).format(count)} ${override}` : this.text(label,{count});
   }
   protected summaryText(key:string,fallback:string){
     return this.summaryFields()?.[key] ?? this.text(fallback);
   }
  private changes=new ChangeTracker();
 private draft(){return {name:this.name,treatmentId:this.treatmentId,email:this.email,phone:this.phone,start:this.start,end:this.end,notes:this.notes,destinationId:this.destinationId,employeeId:this.employeeId,party:this.party(),hotels:this.selectedHotels().map(h=>h.id),regimes:this.hotelRegimes,prices:this.hotelPrices};}
 private pendingChanges=protectUnsavedChanges(()=>!this.success()&&this.changes.hasChanges(this.draft()),()=>this.busy());
 canDeactivate(){return this.pendingChanges.confirm();}
  data=inject(TravelDataService);
  workflow=inject(QuoteWorkflowService);
  route=inject(ActivatedRoute);
  publicRequest=!!this.route.snapshot.data['public'];
  publicCatalogRequest=this.route.snapshot.data['chooseHotel']===true;
  canChooseDestination=!this.publicRequest || this.publicCatalogRequest;
  preview=!!this.route.snapshot.data['preview'];
    multiple=!this.publicRequest && this.route.snapshot.queryParamMap.get('tipo')==='comparativa';
    protected get individual(){return !this.multiple;}
    protected get usesAccountAdvisor(){return this.individual && !this.publicRequest && !this.preview;}
    protected readonly individualCopy=QUOTE_INDIVIDUAL_DEFAULTS;
    protected readonly stepLabels=Object.values(QUOTE_COPY.pasos);
   protected readonly whatsappPattern=QUOTE_WHATSAPP_PATTERN;
   protected readonly advisorLoadFailed=signal(false);
   hotelId=Number(this.route.snapshot.paramMap.get('hotelId'));
   step=signal(0);busy=signal(false);loading=signal(true);loadingHotels=signal(false);error=signal('');success=signal(false);destinations=signal<TravelRecord[]>([]);hotels=signal<TravelRecord[]>([]);selectedHotels=signal<TravelRecord[]>([]);regimeOptions=signal<Record<string,TpSelectSearchOption[]>>({});regimeLoading=signal<Record<string,boolean>>({});regimeErrors=signal<Record<string,string>>({});employees=signal<any[]>([]);today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City'}).format(new Date());name='';email='';phone='';start='';end='';notes='';destinationId:number|null=null;employeeId:number|null=null;hotelRegimes:Record<string,number|null>={};hotelPrices:Record<string,number|null>={};hotelPage=0;hotelTotal=0;nightCount(){return nights(this.start,this.end);}
    protected readonly hotelRequest=this.publicRequest && !this.publicCatalogRequest;
    protected readonly requestHotel=computed(()=>this.hotelRequest ? this.hotels()[0] : undefined);
    protected readonly footer=inject(FooterService);
    protected readonly headerTitle=computed(()=>{
      if(this.individual && this.success())return this.text('¡Listo, {nombre}!',{nombre:this.name.trim()});
      const hotelName=this.requestHotel()?.title?.trim();
     if(hotelName)return this.text('Cotiza tu estancia en {hotel}',{hotel:hotelName});
      return this.individual
        ? this.sharedText('Nueva cotización',this.individualCopy.encabezado.titulo)
        : this.text('Nueva comparativa');
   });
    protected readonly helpWhatsApp=computed(()=>agencyWhatsAppUrl(
      this.text('Hola, necesito ayuda con una cotización.'),
    ));
    protected readonly contactHours=signal('');
    protected readonly confirmationWhatsApp=computed(()=>{
      const folio=this.confirmationFolio();
      return this.contactHours() && folio ? agencyWhatsAppUrl(
        this.text('Hola, quisiera consultar mi solicitud {folio}.',{folio}),
      ) : null;
    });
    protected reviewStay(){
      return formatQuoteStay(this.start,this.end,this.data.language.language());
    }
    protected selectedPlan(hotelId:string):string|undefined {
      return this.regimeOptions()[hotelId]?.find(option=>option.value===this.hotelRegimes[hotelId])?.label;
    }
    protected summaryPlan(plan:string){
      const label=this.summaryFields()?.['plan'] ?? this.copy()['resumen']?.['plan'];
      if(label==='')return plan;
      return label ? `${label}: ${plan}` : this.text('Plan: {plan}',{plan});
    }
   hasMoreHotels(){return this.canChooseDestination && (this.hotelPage+1)*PAGE_SIZE<this.hotelTotal;}
  destinationOptions=computed<TpSelectSearchOption[]>(()=>this.destinations().map(destination=>({value:Number(destination.id),label:destination.title})));
  private readonly copyService=inject(QuoteCopyService);
  private readonly loadedCopy=signal<{language:string;textos:CopyBlock}|null>(null);
  readonly copyPending=computed(()=>!this.preview&&this.loadedCopy()?.language!==this.data.language.language());
   readonly copy=computed<CopyBlock>(()=>{
    const current=this.loadedCopy();
    return current?.language===this.data.language.language()?current.textos:{};
   });
   private readonly summaryFields=computed(()=>this.copy()[summaryGroup(this.step())]);
   private readonly theme=inject(ThemeService);
    protected readonly summaryColors=computed(()=>quoteSummaryColors(this.summaryFields(),this.theme.dark()));
  constructor(){
    if(this.preview)return;
    effect(onCleanup=>{
      const language=this.data.language.language();
      this.loadedCopy.set(null);
      let current=true;
      onCleanup(()=>{current=false;});
      void this.copyService.loadLanguage(language).then(textos=>{
        if(current)this.loadedCopy.set({language,textos});
      }).catch(()=>{if(current)this.loadedCopy.set({language,textos:{}});});
    });
  }
  employeeOptions=computed<TpSelectSearchOption[]>(()=>this.employees().map(employee=>({value:employee.id,label:employee.nombre})));
  treatmentId:number|null=null;
  roomTypes=signal<RoomType[]>([]);
   roomConfigurationValidity=computed(()=>this.rooms().every(room=>validRoomConfiguration(room,this.roomTypes())));
  treatments=signal<Array<{id:number;nombre:string;abreviacion:string}>>([]);
  treatmentOptions=computed<TpSelectSearchOption[]>(()=>[
    {value:'',label:this.text('Sin prefijo')},
    ...this.treatments().map(treatment=>({value:treatment.id,label:`${treatment.abreviacion} — ${treatment.nombre}`})),
  ]);
  async ngOnInit(){try{
    if(this.individual)void this.footer.load().catch(()=>{ /* Keep the original PDF when settings are unavailable. */ });
    const {whatsAppHours,...limits}=await this.settings.load();
    this.roomLimits.set(limits);
    this.contactHours.set(whatsAppHours);
   this.party.update(party=>({...party,adults:Math.min(party.adults,limits.maxPeoplePerRoom)}));
   this.limitsReady.set(true);
    await this.loadDestinations();this.employeeId=null;
     if(this.multiple)this.treatments.set(await this.data.legacy.obtenerTratamientosActivos());
     if(!this.preview || this.multiple){
       try{
         const advisors=await this.data.employees.asesoresCotizacion();
         if(advisors.error)throw advisors.error;
         this.employees.set(advisors.data||[]);
       }catch(error){
         if(this.usesAccountAdvisor)throw new Error('No pudimos verificar el asesor de tu cuenta. Recarga la página para reintentar.');
         if(this.multiple)throw error;
         this.advisorLoadFailed.set(true);
       }
       if(!this.publicRequest){
         const ownId=this.data.auth.identity()?.employeeId;
         if(this.employees().some(employee=>employee.id===ownId))this.employeeId=ownId||null;
         else if(this.usesAccountAdvisor)this.error.set('Tu cuenta no tiene un asesor activo habilitado para cotizar.');
         else if(!this.employees().length)throw new Error('No hay asesores disponibles para esta solicitud.');
       }
     }
  if(this.publicRequest&&this.hotelId){
   const hotel=await this.data.hotels.infoHotel(this.hotelId,'es');
   if(!hotel)throw new Error('No encontramos el hotel.');
   this.destinationId=hotel.catalogo_destino_id||null;
   const [legacyDestination]=[hotel.destino].flat();
    const destinationName=hotel.catalogoDestino?.nombre?.trim()
     || this.destinations().find(destination=>Number(destination.id)===this.destinationId)?.title
     || legacyDestination?.nombre || '';
   const record:TravelRecord={id:String(this.hotelId),title:hotel.nombre_hotel,subtitle:destinationName,image:hotel.fondo||'',status:'',raw:hotel};
   this.hotels.set([record]);
   this.selectedHotels.set([record]);
   this.hotelRegimes[record.id]=hotel.regimen_id||null;
    await this.loadHotelRegimes(record);
   }
   this.roomTypes.set(await this.data.catalogs.obtenerTiposHabitacionCamas(this.data.language.language()));
  }catch(e){this.error.set(e instanceof Error?e.message:'No pudimos cargar las opciones.');}finally{this.changes.capture(this.draft());this.loading.set(false);}}
  async loadDestinations(){
   const national=this.loadDestinationPages('NACIONAL');
    if(!this.individual || !this.canChooseDestination){
    this.destinations.set(await national);
    return;
   }
   const [nationalRows,internationalRows]=await Promise.all([national,this.loadDestinationPages('INTERNACIONAL')]);
   const uniqueDestinations=new Map(nationalRows.map(row=>[row.id,row]));
   for(const row of internationalRows)uniqueDestinations.set(row.id,row);
   this.destinations.set([...uniqueDestinations.values()]);
  }
  private async loadDestinationPages(type:'NACIONAL'|'INTERNACIONAL'){
   const first=await this.data.publicDestinations(type);
   const rows=[...first.items];
   for(let page=1;this.canChooseDestination && rows.length<first.total;page++){
    const more=await this.data.publicDestinations(type,page);
    if(!more.items.length)break;
    rows.push(...more.items);
   }
   return rows;
  }
  async loadHotels(more=false){
   if(!this.destinationId || this.loadingHotels())return;
   const page=more?this.hotelPage+1:0;
   this.loadingHotels.set(true);
   this.error.set('');
   if(!more){
    this.selectedHotels.set([]);
    this.hotels.set([]);
    this.hotelPage=0;
    this.hotelTotal=0;
   }
   try{
    const result=await this.data.hotelPage(this.destinationId,page);
    this.hotels.update(old=>more?[...old,...result.items]:result.items);
    this.hotelPage=page;
    this.hotelTotal=result.total;
   }catch{
    this.error.set('No pudimos cargar los hoteles de ese destino.');
   }finally{
    this.loadingHotels.set(false);
   }
  }
 async toggleHotel(record:TravelRecord){const exists=this.selectedHotels().some(r=>r.id===record.id);this.selectedHotels.update(rows=>exists?rows.filter(r=>r.id!==record.id):this.multiple?[...rows,record]:[record]);if(!exists)await this.loadHotelRegimes(record);}
 async loadHotelRegimes(record:TravelRecord){
  if(this.regimeLoading()[record.id])return;
  this.regimeLoading.update(rows=>({...rows,[record.id]:true}));
  this.regimeErrors.update(rows=>({...rows,[record.id]:''}));
  try{
   const configured=await this.data.cached('quote-hotel-regimes:'+this.data.language.language()+':'+record.id,()=>this.data.hotels.obtenerRegimenesCotizacionHotel(Number(record.id),this.data.language.language()));
   this.regimeOptions.update(rows=>({...rows,[record.id]:configured.map(regime=>({value:regime.id,label:regime.descripcion}))}));
   if(!configured.some(regime=>regime.id===this.hotelRegimes[record.id])){
    this.hotelRegimes[record.id]=configured.find(regime=>regime.principal)?.id??(configured.length===1?configured[0].id:null);
   }
  }catch(e){
   this.regimeOptions.update(rows=>({...rows,[record.id]:[]}));
   this.hotelRegimes[record.id]=null;
   this.regimeErrors.update(rows=>({...rows,[record.id]:'No pudimos cargar los regímenes de este hotel.'}));
  }finally{this.regimeLoading.update(rows=>({...rows,[record.id]:false}));}
 }
 regimesReady(){return this.selectedHotels().every(hotel=>!this.regimeLoading()[hotel.id]&&!this.regimeErrors()[hotel.id]&&(!this.regimeOptions()[hotel.id]?.length||this.regimeOptions()[hotel.id].some(option=>option.value===this.hotelRegimes[hotel.id])));}
 selected(id:string){return this.selectedHotels().some(r=>r.id===id);}
   next(){
     this.error.set('');
     if(this.step()===1 && this.hasChildConflict())return;
     if(this.step()===0){
        if((this.multiple || this.usesAccountAdvisor)&&!this.employees().some(employee=>employee.id===this.employeeId)){
          this.error.set(this.multiple ? 'Selecciona un asesor para tu solicitud.' : 'Tu cuenta no tiene un asesor activo habilitado para cotizar.');return;
       }
       if(!this.roomConfigurationValidity()){
         this.error.set('Selecciona un tipo de habitación válido y revisa las camas elegidas, si las indicaste.');return;
       }
       if(!this.name.trim()||!this.phone.trim()||!this.nightCount()||!this.configuredRoomsValid()){
          this.error.set(this.individual?'Completa los campos con *':'Completa el nombre, teléfono, fechas y las edades de los menores.');return;
       }
     }
     if(this.step()===1&&!this.regimesReady()){this.error.set('Revisa el régimen de alojamiento de cada hotel.');return;}
     if(this.step()===1&&!this.selectedHotels().length){this.error.set('Selecciona al menos un hotel.');return;}
     this.step.update(s=>Math.min(2,s+1));
   }
   async save(){
     if(this.preview||this.busy()||this.success()||this.hasChildConflict()||!this.configuredRoomsValid())return;
    this.busy.set(true);
    this.error.set('');
    try{
      const destinationName=this.destinations().find(r=>Number(r.id)===this.destinationId)?.title||this.selectedHotels()[0]?.subtitle||'';
        const result=await this.workflow.create({name:this.name,treatmentId:this.treatmentId,email:this.email,phone:this.phone,start:this.start,end:this.end,destinationId:this.destinationId||0,destinationName,rooms:this.rooms(),notes:this.notes,multiple:this.multiple,employeeId:this.employeeId,language:this.data.language.language(),hotels:this.selectedHotels().map(h=>({id:Number(h.id),name:h.title,regimeId:this.hotelRegimes[h.id]??null,price:this.hotelPrices[h.id]??null}))},this.publicRequest);
         if(!this.multiple)this.confirmationFolio.set(`TP-${String(result.id).padStart(4,'0')}`);
         if(!this.publicRequest)this.savedQuoteSegment.set(this.multiple?result.public_id:quoteAdminSegment(result.id,result.public_id));
       this.changes.capture(this.draft());
       this.success.set(true);
     }catch(e){
       this.error.set(e instanceof Error?e.message:'No pudimos guardar la solicitud.');
     }finally{
       this.busy.set(false);
       this.pendingChanges.sync();
     }
  }
}

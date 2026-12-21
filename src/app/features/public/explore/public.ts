import {CopyContent, copyPlainText} from '../../../shared/components/text-editor-panel/copy-content';
import {PublicNavigation} from '../../../shared/components/public-navigation/public-navigation';
import {hotelZoneLabel} from '../../../data/utils/hotel-zones';
import {ImagenesCarruselComponent} from '../../../shared/components/imagenes-carrusel/imagenes-carrusel.component';
import {RangeSlider} from '../../../shared/components/range-slider/range-slider';
import {Dialog} from '../../../shared/components/dialog/dialog';
import {FormsModule} from '@angular/forms';
import {TpInputComponent} from '../../../shared/components/tp-input/tp-input.component';
import {TpMultiselectComponent} from '../../../shared/components/tp-multiselect/tp-multiselect.component';
import {CustomSwitchComponent} from '../../../shared/components/custom-switch/custom-switch.component';
import { DestinationFacts } from '../../destinations/components/destination-facts/destination-facts';
import { destinationPhotos } from '../../destinations/utils/destination-photos';
import { destinationDetailHeading, type DestinationHeadingRecord } from '../../destinations/utils/destination-detail-heading';
import { PhotoCarousel } from '../../../shared/components/photo-carousel/photo-carousel';
import { HotelSuggestions } from '../../hotels/components/hotel-suggestions/hotel-suggestions';
import { hotelBadges } from '../../hotels/utils/hotel-badges';
import { Component, computed, effect, inject, input, resource, signal, OnInit, OnDestroy, ElementRef, TemplateRef, viewChild, afterRenderEffect, DestroyRef } from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { gsap } from 'gsap';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { emptyPublicHotelFilters, normalizeExperience, PublicTravelService, type DestinationExperiences, type PublicHotelFilters } from '../../../data/public/public-travel.service';
import { PublicBrowseStateService } from '../../../data/public/public-browse-state.service';
import { TravelRecord, Page, PAGE_SIZE, normalizeRecord } from '../../../data/models/travel-record';
import { shuffleArray } from '../../../core/utils/random-sample';
import { Button } from '../../../shared/components/button/button';
import { Badge } from '../../../shared/components/badge/badge';
import { Icon } from '../../../shared/components/icon/icon';
import { ImageCard } from '../../../shared/components/image-card/image-card';
import { State } from '../../../shared/components/state/state';
import { FilterBar } from '../../../shared/components/filter-bar/filter-bar';
import { LocationMap } from '../../../shared/components/location-map/location-map';
import { BackButton } from '../../../shared/components/back-button/back-button';
import { PublicFooter } from '../../../shared/components/public-footer/public-footer';
import { QuickFilters } from '../../../shared/components/quick-filters/quick-filters';
import { HotelInformation } from '../../hotels/components/hotel-information/hotel-information';
import { StarRating } from '../../../shared/components/star-rating/star-rating';
import {InternationalFilters} from '../../../shared/components/international-filters/international-filters';
import {InternationalCountry} from '../../../data/models/international-geography';
import {appendHotelPage} from '../../../data/utils/append-hotel-page';
import {hotelRegimeIds} from '../../../data/utils/hotel-catalog-filters';
import {QuoteCopyService} from '../../quotations/services/quote-copy.service';
import {HOME_COPY} from '../../../../../supabase/functions/_shared/home-copy';
import {DESTINATION_COPY} from '../../../../../supabase/functions/_shared/destination-copy';
import {HOTEL_COPY, hotelInheritsDestinationCopy} from '../../../../../supabase/functions/_shared/hotel-copy';
import {CIRCUITS_COPY} from '../../../../../supabase/functions/_shared/circuits-copy';
import type {CopyBlock} from '../../../../../supabase/functions/_shared/quote-copy';
import type {PublicCopyField} from '../../../shared/models/public-copy-editor';
import {CIRCUIT_SERVICES, type CircuitoPublico, type CircuitService} from '../../../data/models/circuito.interface';
import {agencyWhatsAppUrl} from '../../quotations/models/quote-whatsapp';
import {PublicPromotions} from '../../promotions/public/public-promotions';

type HomeGroup = keyof typeof HOME_COPY;
type HomeKey<G extends HomeGroup> = keyof (typeof HOME_COPY)[G] & string;
type CircuitCopyGroup = keyof typeof CIRCUITS_COPY;
const DESTINATION_EXPERIENCES = [
  {key: 'playa', label: 'Playa', english: 'Beach', aliases: ['playa', 'playas']},
  {key: 'ciudades-coloniales', label: 'Ciudades coloniales', english: 'Colonial cities', aliases: ['ciudad-colonial', 'ciudades-coloniales']},
  {key: 'aventura', label: 'Aventura', english: 'Adventure', aliases: ['aventura']},
  {key: 'cabanas', label: 'Cabañas', english: 'Cabins', aliases: ['cabana', 'cabanas']},
];
const DESTINATION_GROUPS = [
  {key: 'internacionales', label: 'Destinos internacionales', english: 'International destinations'},
  {key: 'todas', label: 'Destinos', english: 'Destinations'},
  ...DESTINATION_EXPERIENCES.map(group => group.key === 'playa'
    ? {...group, label: 'Destinos de playa', english: 'Beach destinations'} : group),
];
const DESTINATION_PREVIEW_RECORD: DestinationHeadingRecord = {
  id: 0, nombre: 'Destino de muestra', slug: '', imagen_destino: null,
  division: null, tipo: null,
};
const PREVIEW_DESTINATION: TravelRecord = {
  id:'muestra',title:'Riviera Maya',subtitle:'Quintana Roo',image:'',status:'',raw:{},
};
const HOTEL_PREVIEW_DETAIL = {id:0,nombre_hotel:'Hotel de muestra',
  catalogoDestino:{nombre:'Destino de muestra'},
  regimenes:[{descripcion:'Solo Hospedaje'}]};
const PREVIEW_HOTEL: TravelRecord = {
  id:'muestra-hotel',title:'Hotel de muestra',subtitle:'',image:'',status:'',raw:{},
};
@Component({
  selector: 'tp-public',
  imports: [CopyContent, PublicNavigation,RangeSlider,Dialog,FormsModule,TpInputComponent,TpMultiselectComponent,CustomSwitchComponent,
    ImagenesCarruselComponent,
    InternationalFilters,
    HotelInformation,
    StarRating,
    QuickFilters,
    PublicFooter,
    BackButton,
    RouterLink,
    Button,
    Badge,
    Icon,
    ImageCard,
    State,
    FilterBar,
    DestinationFacts,
    PhotoCarousel,
    HotelSuggestions,
    LocationMap, NgTemplateOutlet, PublicPromotions,
  ],
  templateUrl: './public.html',
  styleUrls: ['./public.scss', './public-catalog-heading.scss', './public-circuits.scss'],
  host: {'[class.home-preview]':'isCopyPreview()'},
})
export class PublicPage implements OnInit, OnDestroy {
  readonly plainCopy = copyPlainText;
  data = inject(PublicTravelService);
  route = inject(ActivatedRoute);
  router = inject(Router);
  private startAtHome = (this.router.currentNavigation()?.extras.info as {publicSection?:string} | undefined)?.publicSection === 'home';
  private startAtDestinations = (this.router.currentNavigation()?.extras.info as {publicSection?:string} | undefined)?.publicSection === 'destinations';
  private browseStates = inject(PublicBrowseStateService);
  private readonly destroyRef = inject(DestroyRef);
  private browseKey = '/' + this.route.snapshot.pathFromRoot.flatMap(route=>route.url.map(segment=>segment.path)).join('/');
  readonly homeEditor = input<TemplateRef<PublicCopyField>|null>(null);
  readonly destinationEditor = input<TemplateRef<PublicCopyField>|null>(null);
  readonly hotelEditor = input<TemplateRef<PublicCopyField>|null>(null);
  readonly circuitEditor = input<TemplateRef<PublicCopyField>|null>(null);
  readonly isCopyPreview = computed(()=>!!(this.homeEditor() || this.destinationEditor() || this.hotelEditor() || this.circuitEditor()));
  get mode(){return this.circuitEditor() ? 'circuitos' : this.hotelEditor() ? 'hotel' : this.destinationEditor() ? 'destino' : this.homeEditor() ? 'home' : this.route.snapshot.data['mode'] || 'home';}
  private readonly copyService = inject(QuoteCopyService);
  private readonly circuitCopy = resource({
    params: () => !this.circuitEditor() && (this.mode==='circuitos' || this.mode==='circuito')
      ? this.data.language.language() : undefined,
    loader: ({params}): Promise<CopyBlock> => this.copyService.loadLanguage(params, 'circuitos').catch(() => ({})),
  });
  private readonly homeSnapshot = signal<{language:string;textos:CopyBlock}|null>(null);
  private readonly destinationSnapshot = signal<{language:string;textos:CopyBlock}|null>(null);
  private readonly hotelSnapshot = signal<{language:string;textos:CopyBlock}|null>(null);
  readonly destinationCopy = computed(()=>this.destinationSnapshot()?.textos ?? {});
  readonly hotelCopy = computed(()=>this.hotelSnapshot()?.textos ?? {});
  readonly homeCopyPending = computed(()=>!this.homeEditor() && this.mode==='home' &&
    this.homeSnapshot()?.language!==this.data.language.language());
  private usesDestinationCopy(){return !this.isCopyPreview() && (this.mode==='destino' || this.mode==='hotel');}
  readonly destinationCopyPending = computed(()=>this.usesDestinationCopy() &&
    this.destinationSnapshot()?.language!==this.data.language.language());
  private usesHotelCopy(){return !this.isCopyPreview() && this.mode==='hotel';}
  readonly hotelCopyPending = computed(()=>this.usesHotelCopy() &&
    this.hotelSnapshot()?.language!==this.data.language.language());
  readonly copyPending = computed(()=>this.homeCopyPending() || this.destinationCopyPending() || this.hotelCopyPending() || this.circuitCopy.isLoading() ||
    ((this.mode==='hotel' || this.isCopyPreview()) && this.loading()));
  readonly homeCards = computed(()=>
    this.homeEditor()&&!this.loading()&&!this.page().items.length ? [PREVIEW_DESTINATION] : this.page().items);
  readonly circuitCards = computed(() => this.page().items.map(record => record.raw as CircuitoPublico));
  protected readonly destinationPageSize = PAGE_SIZE;
  readonly circuitDetail = signal<CircuitoPublico|null>(null);
  private readonly circuitDateFormat = computed(() =>
    new Intl.DateTimeFormat(this.data.language.language(), {dateStyle:'medium', timeZone:'UTC'}));
  private copyPreviewId = 0;
  get id(): number {return this.hotelEditor() || this.destinationEditor() ? this.copyPreviewId :
    this.route.snapshot.data['publicPlace']?.id ?? Number(this.route.snapshot.paramMap.get('id'));}
  loading = signal(true);
  error = signal('');
  page = signal<Page>({ items: [], total: 0, page: 0 });
  cover = signal<any>(null);
  heroPhotos = signal<Array<{src:string;location:string;homeStyle?:unknown}>>([]);
  detail = signal<any>(null);
  private readonly destinationRecord = signal<DestinationHeadingRecord|null>(null);
  private readonly destinationHeading = computed(() =>
    destinationDetailHeading(this.destinationRecord() ?? (this.destinationEditor() ? DESTINATION_PREVIEW_RECORD : null)));
  protected readonly destinationGroup = computed(() => {
    const {international, category} = this.destinationHeading();
    if (international) return DESTINATION_GROUPS[0];
    const slug = normalizeExperience(category ?? '').replace(/\s+/g, '-');
    const key = DESTINATION_EXPERIENCES.find(group => group.aliases.includes(slug))?.key ?? 'todas';
    return DESTINATION_GROUPS.find(group => group.key === key)!;
  });
  protected readonly destinationEyebrow = computed(() => {
    const {place, region} = this.destinationHeading();
    return region ? `${place} · ${this.text(...region)}` : place;
  });
  protected readonly destinationHotelsHeading = computed(() => {
    const heading = this.destinationHeading().hotels;
    const name = this.detailRecord()?.nombre;
    if (heading) return this.text(...heading);
    return name ? this.text('Hoteles en {destino}', 'Hotels in {destino}').replace('{destino}', () => name)
      : this.text('Hoteles', 'Hotels');
  });
  readonly destinationPreviewDetail = computed(()=>this.detail() ?? DESTINATION_PREVIEW_RECORD);
  readonly detailRecord = computed(()=>this.destinationEditor() ? this.destinationPreviewDetail() :
    this.hotelEditor() ? this.detail() ?? HOTEL_PREVIEW_DETAIL : this.detail());
  readonly suggestedHotels = computed(()=>this.destinationEditor() && !this.page().items.length
     ? {items:[PREVIEW_HOTEL],total:1,page:0} : this.page());
  protected readonly suggestedHotelsLoading = signal(true);
  protected readonly suggestedHotelsError = signal('');
  protected readonly hotelSuggestions = viewChild(HotelSuggestions);
  destinationPhotos = computed(() =>
    destinationPhotos(this.detail()?.atracciones_principales || [], this.cover()?.url_imagen || ''),
  );
  mapOpen = signal(false);
  search = signal('');
  type = signal<'NACIONAL' | 'INTERNACIONAL'>('NACIONAL');
  region=signal<number|null>(null);country=signal<number|null>(null);countries=signal<InternationalCountry[]>([]);
  featuredExperience: 'cabanas'|'' = this.mode==='cabanas' ? 'cabanas' : '';
  experience = signal(this.featuredExperience || 'playa');
  destinationExperiences = signal<DestinationExperiences>({options: []});
  experienceFilters = computed(() => DESTINATION_EXPERIENCES.map(({key,label,english,aliases}) => {
    const category = this.destinationExperiences().options.find(option =>
      [option.slug, option.nombre].some(value => aliases.includes(normalizeExperience(value).replace(/\s+/g, '-'))),
    );
    return {
      key, label: this.homeEditor() ? label : this.text(label, english),
      id: category?.id ?? null, iconSvg: category?.iconSvg,
    };
  }));
  selectedExperience = computed(() => this.experienceFilters().find(option => option.key === this.experience())?.label || '');
  get returnUrl() {
    const slug = this.route.snapshot.data?.['publicPlace']?.destination;
    if (slug) return `/hoteles/${slug}`;
    const previousCatalog = this.route.snapshot.queryParamMap.get('volver') ?? '';
    const previousDestinationId = /^\/(?:destinos|hoteles)\/([1-9]\d*)$/.exec(previousCatalog)?.[1];
    const destinationId = this.detail()?.catalogo_destino_id || previousDestinationId;
    return destinationId ? `/hoteles/${destinationId}` : '/hoteles';
  }
  hotelFilters=signal(emptyPublicHotelFilters());
  hotelRegimes=signal<{value:number;label:string}[]>([]);
  hotelZones = signal<string[]>([]);
  protected hotelZoneOptions = computed(() => this.hotelZones().map(zone => ({value: zone, label: zone})));
  protected hotelSortOptions = computed(() => [
    {value: 'recommended', label: this.text('Recomendados', 'Recommended')},
    {value: 'stars-desc', label: this.text('Más estrellas', 'Most stars')},
    {value: 'stars-asc', label: this.text('Menos estrellas', 'Fewest stars')},
  ]);
  hotelStarRangeValid=computed(()=>{const {starsMin,starsMax}=this.hotelFilterDraft();return starsMin===null||starsMax===null||starsMin<=starsMax;});
  hotelFiltersOpen=signal(false);
  hotelFilterDraft=signal(emptyPublicHotelFilters());
  protected hotelSortSelection = computed(() => [this.hotelFilterDraft().sort]);
  hotelFilterCount=computed(()=>{
    const {search,starsMin,starsMax,regimeIds,zones,adultsOnly,sort}=this.hotelFilters();
    return Number(!!search.trim())+Number(starsMin!==null||starsMax!==null)+Number(regimeIds.length>0)
      + Number(zones.length > 0) + Number(adultsOnly) + Number(sort !== 'recommended');
  });
  openHotelFilters(){this.hotelFilterDraft.set({...this.hotelFilters()});this.hotelFiltersOpen.set(true);}
  changeHotelFilter<K extends keyof PublicHotelFilters>(key: K, value: PublicHotelFilters[K]) {
    this.hotelFilterDraft.update(filters => ({...filters, [key]: value}));
  }
  changeHotelRegimes(values:(string|number)[]){
    const regimeIds=hotelRegimeIds(values);
    this.hotelFilterDraft.update(filters=>({...filters,regimeIds}));
  }
  applyHotelFilters() {
    if (!this.hotelStarRangeValid()) return;
    const draft = this.hotelFilterDraft();
    this.hotelFilters.set({...draft, search: draft.search.trim()});
    this.hotelFiltersOpen.set(false);
    void this.load();
  }
  clearHotelFilters() {
    this.hotelFilterDraft.set(emptyPublicHotelFilters());
    if (!this.hotelFiltersOpen()) this.hotelFilterButton()?.nativeElement.focus();
    this.applyHotelFilters();
  }
  hotelPageSize=signal(12);
  loadingMoreHotels=signal(false);
  moreHotelsError=signal('');
  hasMoreHotels=computed(()=>{
    const {page,total}=this.page();
    return (page+1)*this.hotelPageSize()<total;
  });
  hotelDestinationName = computed(() => this.cover()?.nombre_destino ?? '');
  protected hotelListHeading = computed(() => {
    const destination = this.hotelDestinationName();
    return destination ? this.text('Hoteles en {destino}', 'Hotels in {destino}').replace('{destino}', () => destination)
      : this.text('Hoteles', 'Hotels');
  });
  protected hotelBadges(record: Record<string, unknown>) {
    return hotelBadges(record, (es, en) => this.text(es, en));
  }
  protected readonly hotelBackLabel = computed(() => {
    const hotel = this.detailRecord();
    const name = hotel?.catalogoDestino?.nombre?.trim();
    return hotel?.catalogo_destino_id && name
      ? this.text('Hoteles en {destino}', 'Hotels in {destino}').replace('{destino}', () => name)
      : this.text('Hoteles', 'Hotels');
  });
  protected readonly hotelEyebrow = computed(() => {
    const hotel = this.detailRecord();
    const destination = hotel?.catalogoDestino?.nombre?.trim() || hotel?.destino?.nombre?.trim();
    const zone = hotelZoneLabel(hotel?.zonas);
    return [destination, zone].filter(Boolean).join(' · ');
  });
  protected hotelDetailBadges = computed(() => this.hotelBadges(this.detailRecord() ?? {}));
  protected readonly hotelAdultsOnly = computed(() =>
    this.detailRecord()?.conceptos_publicos?.some((concept: {concepto_clave: string}) =>
      concept.concepto_clave === 'solo_adultos') ?? false);
  protected readonly hotelWhatsApp = agencyWhatsAppUrl('Hola, me gustaría recibir una recomendación de hotel.');
  homeSection=signal<'home'|'destinations'>('home');
  activeSection=computed(()=>this.mode==='promociones'?'offers':this.mode==='home'?this.homeSection():this.mode==='circuitos'||this.mode==='circuito'?'circuits':'destinations');
  showBackToTop=signal(false);
  private isDestinationCatalog(){return this.mode==='home'||this.mode==='destinos'||(this.mode==='hoteles'&&!this.id);}
  updateActiveSection(){
    const root=this.scrollArea()?.nativeElement;
    const section=this.destinationSection()?.nativeElement;
    if(!root)return;
    this.lastScrollTop=root.scrollTop;
    const distance=this.isDestinationCatalog()&&section
      ?root.getBoundingClientRect().top-section.getBoundingClientRect().top
      :root.scrollTop;
    this.showBackToTop.set((this.isDestinationCatalog()||this.mode==='hoteles'&&!!this.id)&&distance>=root.clientHeight);
    if(this.mode==='home'&&section)this.homeSection.set(section.getBoundingClientRect().top<=root.getBoundingClientRect().top+root.clientHeight*.3?'destinations':'home');
  }
  backToTop(){
    this.catalogHeading()?.nativeElement.focus({preventScroll:true});
    if(this.isDestinationCatalog())this.scrollToDestinations();
    else this.scrollContent(0);
  }
  private lastScrollTop = 0;
  private pendingDestinations = signal(false);
  private pendingScroll = signal<number|null>(null);
  private generation = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private scrollArea = viewChild<ElementRef<HTMLElement>>('scrollArea');
  private destinationSection = viewChild<ElementRef<HTMLElement>>('destinationSection');
  private catalogHeading = viewChild<ElementRef<HTMLElement>>('catalogHeading');
  private hotelLoadMore = viewChild<ElementRef<HTMLElement>>('hotelLoadMore');
  private hotelFilterButton = viewChild('hotelFilterButton', {read: ElementRef<HTMLButtonElement>});
  constructor() {
    effect(onCleanup=>{
      if(this.homeEditor()||this.mode!=='home')return;
      const language=this.data.language.language();
      this.homeSnapshot.set(null);
      let current=true;
      onCleanup(()=>{current=false;});
      const resolve=(textos:CopyBlock)=>{if(current)this.homeSnapshot.set({language,textos});};
      void this.copyService.loadLanguage(language,'inicio').then(resolve,()=>resolve({}));
    });
    effect(onCleanup=>{
      if(!this.usesDestinationCopy())return;
      const language=this.data.language.language();
      this.destinationSnapshot.set(null);
      let current=true;
      onCleanup(()=>{current=false;});
      const resolve=(textos:CopyBlock)=>{if(current)this.destinationSnapshot.set({language,textos});};
      void this.copyService.loadLanguage(language,'destino').then(resolve,()=>resolve({}));
    });
    effect(onCleanup=>{
      if(!this.usesHotelCopy())return;
      const language=this.data.language.language();
      this.hotelSnapshot.set(null);
      let current=true;
      onCleanup(()=>{current=false;});
      const resolve=(textos:CopyBlock)=>{if(current)this.hotelSnapshot.set({language,textos});};
      void this.copyService.loadLanguage(language,'hotel').then(resolve,()=>resolve({}));
    });
    afterRenderEffect(()=>{
      const top = this.pendingScroll();
      const destinations = this.pendingDestinations();
      const area = this.scrollArea()?.nativeElement;
      const section = this.destinationSection()?.nativeElement;
      if ((!destinations && top===null) || this.loading() || this.copyPending() || !area || (destinations && !section)) return;
      gsap.killTweensOf(area);
      area.scrollTop = destinations
        ? area.scrollTop + section!.getBoundingClientRect().top - area.getBoundingClientRect().top
        : top!;
      this.lastScrollTop = area.scrollTop;
      this.pendingScroll.set(null);
      this.pendingDestinations.set(false);
      this.updateActiveSection();
    });
    afterRenderEffect((onCleanup)=>{
      const root = this.scrollArea()?.nativeElement;
      const target = this.hotelLoadMore()?.nativeElement;
      if (!root || !target || !this.hasMoreHotels() || this.loadingMoreHotels() ||
          this.moreHotelsError() || typeof IntersectionObserver === 'undefined') return;

      const observer = new IntersectionObserver(([entry])=>{
        if (entry.isIntersecting) void this.loadMoreHotels();
      }, {root, rootMargin: '0px 0px 180px'});
      observer.observe(target);
      onCleanup(()=>{
        observer.disconnect();
        observer.takeRecords();
      });
    });
  }
  navigateDestinations(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (this.mode === 'home') this.scrollToDestinations();
    else void this.router.navigate(['/'], { fragment: 'destinos', info:{publicSection:'destinations'} });
  }
  navigateHome(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (this.mode === 'home') this.scrollContent(0);
    else void this.router.navigate(['/'], {info:{publicSection:'home'}});
  }
  private scrollToDestinations() {
    const area = this.scrollArea()?.nativeElement;
    const section = this.destinationSection()?.nativeElement;
    if (!area || !section) return;
    this.scrollContent(area.scrollTop + section.getBoundingClientRect().top - area.getBoundingClientRect().top);
  }
  private scrollContent(top: number) {
    const area = this.scrollArea()?.nativeElement;
    if (!area) return;
    gsap.killTweensOf(area);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) area.scrollTop = top;
    else gsap.to(area, { scrollTop: top, duration: 0.65, ease: 'power2.inOut', overwrite: true });
  }
  ngOnInit() {
    if(this.circuitEditor()){this.loading.set(false);return;}
    if(this.isCopyPreview()){void this.load();return;}
    if(this.mode==='circuito' || this.mode==='destino' || this.mode==='hotel'){
      this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(()=>{
        this.detail.set(null);
        void this.load();
      });
      return;
    }
    if(this.mode==='hoteles'&&this.id){
      let current=this.id;
      this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(()=>{
        if(current===this.id)return;
        this.saveBrowseState();
        current=this.id;
        this.browseKey='/' + this.route.snapshot.url.map(segment=>segment.path).join('/');
        this.hotelFilters.set(emptyPublicHotelFilters());
        this.search.set('');
        this.pendingScroll.set(0);
        void this.load();
      });
    }
    const group = this.mode === 'destinos'
      ? DESTINATION_GROUPS.find(group => group.key === this.route.snapshot.queryParamMap.get('grupo')) : undefined;
    const requestedType = group?.key === 'internacionales' ? 'INTERNACIONAL' : 'NACIONAL';
    const requestedExperience = group?.key === 'internacionales' ? 'todas' : group?.key;
    const saved = this.isBrowsePage() ? this.browseStates.get(this.browseKey) : undefined;
    const state = group && (saved?.type !== requestedType || saved?.experience !== requestedExperience
      || saved?.search || saved?.region || saved?.country) ? undefined : saved;
    if (group && requestedExperience) {
      this.type.set(requestedType);
      this.experience.set(requestedExperience);
    }
    // An explicit header click wins over the previously saved homepage scroll.
    this.pendingDestinations.set(this.mode==='home'&&(this.startAtDestinations||(!state&&this.route.snapshot.fragment==='destinos')));
    if (state) {
      this.search.set(state.search);
      this.type.set(state.type);
      this.region.set(state.region);
      this.country.set(state.country);
      this.experience.set(state.experience);
      this.destinationExperiences.set(state.experiences);
      this.countries.set(state.countries);
      this.page.set(state.page);
      this.cover.set(state.cover);
      this.heroPhotos.set(state.heroPhotos);
      this.hotelFilters.set(state.hotelFilters);
      this.hotelRegimes.set(state.hotelRegimes);
      this.hotelZones.set(state.hotelZones);
      this.hotelPageSize.set(state.hotelPageSize);
      this.homeSection.set(this.startAtHome ? 'home' : state.homeSection);
      this.loading.set(false);
      this.pendingScroll.set(this.startAtHome ? 0 : state.scrollTop);
    }
    // Keep every loaded batch when returning from a hotel, not just the last page.
    if (!(state && this.mode==='hoteles' && this.id))
      void this.load(state?.page.page ?? 0, !!state);
  }
  private isBrowsePage() { return ['home','destinos','hoteles','circuitos','cabanas'].includes(this.mode); }
  private saveBrowseState() {
    if (!this.isBrowsePage() || this.error() || (this.mode === 'hoteles' && this.id && this.loading())) return;
    this.browseStates.save(this.browseKey, {
      search:this.search(),type:this.type(),region:this.region(),country:this.country(),
      experience:this.experience(),experiences:this.destinationExperiences(),
      countries:this.countries(),page:this.page(),cover:this.cover(),heroPhotos:this.heroPhotos(),
      hotelFilters:this.hotelFilters(),hotelRegimes:this.hotelRegimes(),hotelZones:this.hotelZones(),hotelPageSize:this.hotelPageSize(),
      homeSection:this.homeSection(),scrollTop:this.lastScrollTop,
    });
  }
  ngOnDestroy() {
    if(!this.isCopyPreview())this.saveBrowseState();
    clearTimeout(this.timer);
    const area = this.scrollArea()?.nativeElement;
    if (area) gsap.killTweensOf(area);
    this.generation++;
  }
  retryLoad() {
    if (this.route.snapshot.data['publicPlace']?.error) location.reload();
    else void this.load();
  }
  async load(page = 0, retainContent = false) {
    if (this.mode === 'promociones') return;
    const generation = ++this.generation;
    this.loadingMoreHotels.set(false);
    this.moreHotelsError.set('');
    if (!retainContent) this.loading.set(true);
    this.error.set('');
    try {
      const mode = this.mode;
      const routeError = this.route.snapshot.data['publicPlace']?.error;
      if (routeError) throw new Error(routeError);
      if ((mode === 'hotel' && this.hotelEditor()) || (mode === 'destino' && this.destinationEditor())) {
        if (!this.copyPreviewId) {
          const id = await this.data.randomCopyPreviewId(mode);
          if (generation !== this.generation || !id) return;
          this.copyPreviewId = id;
        }
      }
      if (mode === 'hotel') {
        const language = this.hotelEditor() ? 'es' : this.data.language.language();
        const detail = await this.data.cached('hotel-detail:' + this.id, () =>
          this.data.hotels.infoHotel(this.id, language), undefined, language,
        );
        if (generation !== this.generation) return;
        if (!detail) throw new Error('No encontramos ese hotel.');
        this.detail.set(detail);
        this.cover.set({ url_imagen: detail.fondo, nombre_destino: detail.nombre_hotel });
      } else if (mode === 'destino') {
        this.destinationRecord.set(null);
        this.detail.set(null);
        this.mapOpen.set(false);
        const language = this.destinationEditor() ? 'es' : this.data.language.language();
        void this.loadSuggestedHotels();
        const [record, info] = await Promise.all([
          this.data.backend.client
            .from('catalogo_destinos')
            .select(`id,nombre,slug,imagen_destino,
              division:divisiones_area!catalogo_destinos_division_area_id_fkey(
                nombre,slug,pais:paises!divisiones_area_pais_id_fkey(nombre,iso2,region:regiones(nombre))
              ),tipo:catalogo_tipos_turisticos(slug)`)
            .eq('id', this.id)
            .eq('activo', true)
            .maybeSingle().overrideTypes<DestinationHeadingRecord, {merge:false}>(),
          this.data.cached('destination-detail:' + this.id, () =>
            this.data.destinations.obtenerDetalleDestino(this.id, language), undefined, language,
          ),
        ]);
        if (generation !== this.generation) return;
        if (record.error || !record.data) throw new Error('No encontramos este destino.');
        this.destinationRecord.set(record.data);
        this.detail.set({ ...record.data, ...info?.[0] });
        this.cover.set({
          url_imagen:
            info?.[0]?.atracciones_principales?.find((attraction: any) => attraction.imagen_fondo)
              ?.imagen_fondo || record.data.imagen_destino,
          nombre_destino: record.data.nombre,
        });
      } else if (this.mode === 'hoteles' && this.id) {
        const [p, regimes, zones, destinationName] = await Promise.all([
          this.data.hotelPage(this.id, page, this.hotelPageSize(),this.hotelFilters()),
          this.data.hotelRegimeOptions(),
          this.data.hotelZones(this.id),
          this.data.cached('hotel-destination-name:' + this.id, async () => {
            const { data, error } = await this.data.backend.client
              .from('catalogo_destinos').select('nombre').eq('id', this.id).maybeSingle();
            if (error) throw error;
            return data?.nombre || '';
          }),
        ]);
        if (generation !== this.generation) return;
        this.page.set(p);
        this.hotelRegimes.set(regimes);
        this.hotelZones.set(zones);
        this.cover.set({nombre_destino: destinationName});
      } else if (this.mode === 'circuitos') {
        const rows = await this.data.cached('public-circuits', () =>
          this.data.circuits.listCircuitosPublicos(this.data.language.language()),
        );
        if (generation === this.generation)
          this.page.set({
            items: rows.map((r) => normalizeRecord(r, 'circuitos')),
            total: rows.length,
            page: 0,
          });
      } else if (this.mode === 'circuito') {
        const language = this.data.language.language();
        const id = this.id;
        const circuit = await this.data.cached('public-circuit:' + id, () =>
          this.data.circuits.infoCircuito(id, language), undefined, language);
        if (generation !== this.generation) return;
        if (!circuit) {
          await this.router.navigate(['/circuitos'], {replaceUrl:true});
          return;
        }
        this.circuitDetail.set(circuit);
      } else {
        const [experienceCatalog, covers, geography] = await Promise.all([
          this.data.destinationExperiences(),
          this.data.coverImages(),
          this.type()==='INTERNACIONAL' ? this.data.internationalGeography() : Promise.resolve([]),
        ]);
        if (generation !== this.generation) return;
        this.destinationExperiences.set(experienceCatalog);
        const experienceId = this.experienceFilters().find(option => option.key === this.experience())?.id ?? null;
        if (this.region()!==null && !geography.some(country=>country.regionId===this.region())) {
          this.region.set(null);
          page = 0;
        }
        if (this.country()!==null && !geography.some(country=>country.id===this.country() && (this.region()===null || country.regionId===this.region()))) {
          this.country.set(null);
          page = 0;
        }
        const result = experienceId !== null || this.experience() === 'todas'
          ? await this.data.publicDestinations(this.type(),page,this.search(),experienceId,this.region(),this.country())
          : {items:[],total:0,page};
        if (generation !== this.generation) return;
        this.page.set(result);
        this.countries.set(geography);
        this.cover.set(covers[0] || null);
        const heroList = covers
          .filter((photo: any) => !!photo.url_imagen)
          .map((photo: any) => ({
            src: photo.url_imagen,
            location: photo.nombre_destino || 'Trotapie Travel',
            homeStyle: photo.presentacion || {},
          }));
        this.heroPhotos.set(shuffleArray(heroList));
      }
    } catch (e) {
      if (generation === this.generation)
        this.error.set(e instanceof Error ? e.message : 'No pudimos cargar esta información.');
    } finally {
      if (generation === this.generation) {
        if (this.destinationEditor() && !this.copyPreviewId) this.suggestedHotelsLoading.set(false);
        this.loading.set(false);
      }
    }
  }
  async loadMoreHotels() {
    if(this.mode!=='hoteles'||!this.id||this.loading()||this.loadingMoreHotels()||!this.hasMoreHotels())return;
    const generation=++this.generation;
    this.loadingMoreHotels.set(true);
    this.moreHotelsError.set('');
    try {
      const next=await this.data.hotelPage(this.id,this.page().page+1,this.hotelPageSize(),this.hotelFilters());
      if(generation!==this.generation)return;
      this.page.update(current=>appendHotelPage(current,next));
    } catch(e) {
      if(generation===this.generation)
        this.moreHotelsError.set(e instanceof Error?e.message:this.text('No pudimos cargar más hoteles. Inténtalo de nuevo.','We could not load more hotels. Please try again.'));
    } finally {
      if(generation===this.generation)this.loadingMoreHotels.set(false);
    }
  }
  changeSearch(text: string) {
    this.search.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(), 300);
  }
  changeType(type: string) {
    clearTimeout(this.timer);this.region.set(null);this.country.set(null);
    this.type.set(type as 'NACIONAL' | 'INTERNACIONAL');
    void this.load();
  }
  changeRegion(id:number|null){clearTimeout(this.timer);this.region.set(id);this.country.set(null);void this.load();}
  changeCountry(id:number|null){clearTimeout(this.timer);this.country.set(id);void this.load();}
  clearGeography(){clearTimeout(this.timer);this.region.set(null);this.country.set(null);void this.load();}
  showAllInternationalDestinations() {
    this.experience.set('todas');
    this.search.set('');
    this.clearGeography();
  }
  protected async loadSuggestedHotels() {
    const generation = this.generation;
    this.suggestedHotelsLoading.set(true);
    this.suggestedHotelsError.set('');
    this.page.set({items: [], total: 0, page: 0});
    try {
      const hotels = await this.data.featuredHotels(this.id, this.destinationEditor() ? 'es' : this.data.language.language());
      if (generation === this.generation) this.page.set(hotels);
    } catch {
      if (generation === this.generation) this.suggestedHotelsError.set(
        this.text('No pudimos cargar los hoteles de este destino.', 'We could not load hotels for this destination.'));
    } finally {
      if (generation === this.generation) this.suggestedHotelsLoading.set(false);
    }
  }
  changeExperience(key: string) { if(key===this.experience()||!this.experienceFilters().some(option=>option.key===key))return;clearTimeout(this.timer);this.experience.set(key);void this.load(); }
  open(record: TravelRecord) {
    this.lastScrollTop = this.scrollArea()?.nativeElement.scrollTop ?? this.lastScrollTop;
    this.saveBrowseState();
    if ((this.mode === 'hoteles' && this.id) || this.mode === 'destino')
      void this.router.navigate(['/hoteles', this.route.snapshot.data['publicPlace'].destination, record.id]);
    else if (this.mode === 'hoteles') void this.router.navigate(['/hoteles', record.id]);
    else void this.router.navigate(['/destinos', record.id]);
  }
  circuitWhatsApp(name?: string) {
    return agencyWhatsAppUrl(name
      ? `Hola, me interesa cotizar el circuito ${name}.`
      : 'Hola, tengo una ruta en mente y me gustaría cotizar un circuito.');
  }
  protected readonly cabinWhatsApp = agencyWhatsAppUrl('Hola, me gustaría cotizar una cabaña.');
  circuitServiceLabel(service: CircuitService) {
    return this.text(CIRCUIT_SERVICES[service]);
  }
  circuitDepartureLabel(date: string) {
    return this.circuitDateFormat().format(new Date(`${date}T00:00:00Z`));
  }
  circuitField<G extends CircuitCopyGroup>(group: G, key: keyof (typeof CIRCUITS_COPY)[G] & string,
    variant?: PublicCopyField['variant'], icon?: PublicCopyField['icon']): PublicCopyField {
    return {group,key,fallback:CIRCUITS_COPY[group][key] as string,variant,icon};
  }
  circuitText({group,key,fallback}: PublicCopyField) {
    return (this.circuitCopy.hasValue() ? this.circuitCopy.value()[group]?.[key] : undefined) ?? this.text(fallback);
  }
  text(es: string, en?: string) {
    return this.data.language.translateText(es, en);
  }
  homeField<G extends HomeGroup>(group:G,key:HomeKey<G>,icon?:string,variant?:PublicCopyField['variant']):PublicCopyField {
    return {group,key,fallback:HOME_COPY[group][key] as string,icon,variant};
  }
  homeText<G extends HomeGroup>(group:G,key:HomeKey<G>,english:string) {
    const fallback=this.homeField(group,key).fallback;
    if(this.homeEditor())return fallback;
    if(this.homeCopyPending())return '';
    return (this.mode==='home' ? this.homeSnapshot()?.textos[group]?.[key] : undefined) ?? this.text(fallback,english);
  }
  destinationField(key:'ubicacion'):PublicCopyField {
    return {group:'ficha',key,fallback:DESTINATION_COPY.ficha[key],icon:'pin',variant:'quiet'};
  }
  destinationText(key:'ubicacion',english:string) {
    return this.destinationCopy().ficha?.[key] ?? this.text(DESTINATION_COPY.ficha[key],english);
  }
  hotelField(key:keyof typeof HOTEL_COPY.ficha):PublicCopyField {
    return {group:'ficha',key,fallback:HOTEL_COPY.ficha[key],
      ...(key==='ubicacion' ? {icon:'pin',variant:'quiet'} :
        key==='cotizar' ? {icon:'quote',variant:'primary'} : {})};
  }
  hotelText(key:keyof typeof HOTEL_COPY.ficha,english:string) {
    const inherited=hotelInheritsDestinationCopy('ficha',key) ? this.destinationCopy().ficha?.[key] : undefined;
    return this.hotelCopy().ficha?.[key] ?? inherited ?? this.text(HOTEL_COPY.ficha[key],english);
  }
  imageError(event: Event) {
    (event.target as HTMLImageElement).src = '/brand/iso.png';
  }
}

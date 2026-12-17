import {Component,computed,inject,input,output,resource,signal,viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DestinationZonesService,type Vertex,type ZoneSummary} from '../../../../data/queries/destination-zones.service';
import {ZoneMap} from '../../../../shared/components/zone-map/zone-map';
import {Button} from '../../../../shared/components/button/button';
import {Dialog} from '../../../../shared/components/dialog/dialog';
import {Icon} from '../../../../shared/components/icon/icon';
import {Field} from '../../../../shared/components/field/field';
import {externalMapUrl,hotelPoint,parseMapPoint} from '../../../../shared/utils/location';

interface Place {name:string; address:string; point:Vertex}
interface Feature {geometry:{coordinates:[number,number]};properties:Record<string,string>}

@Component({
  imports: [Button,Dialog,Field,FormsModule,Icon,ZoneMap],
  selector: 'tp-hotel-location',
  styleUrl: './hotel-location.scss',
  templateUrl: './hotel-location.html',
})
export class HotelLocation {
  private service=inject(DestinationZonesService);
  destination=input.required<number>();
  zones=input.required<ZoneSummary[]>();
  point=input.required<Vertex|null>();
  value=input('');
  changed=output<{value:string;point:Vertex|null}>();
  map=viewChild(ZoneMap);
  query=signal('');
  message=signal('');
  searchTerm=signal<string|undefined>(undefined);
  destinationInfo=resource({
    params:()=>this.destination(),
    loader:async({params,abortSignal})=>{
      const info=await this.service.destination(params);
      if(!info.name||this.point()||this.zones().length||parseMapPoint(info.location))return info;
      // A city search only centers the basemap; it must never assign a hotel.
      try {
        const url=new URL('https://photon.komoot.io/api/');
        url.searchParams.set('q',info.name);
        url.searchParams.set('layer','city');
        url.searchParams.set('limit','1');
        const response=await fetch(url,{signal:AbortSignal.any([abortSignal,AbortSignal.timeout(4000)])});
        if(response.ok){
          const [lng,lat]=(await response.json()).features[0]?.geometry.coordinates??[];
          if(Number.isFinite(lat)&&Number.isFinite(lng))return {...info,location:`${lat},${lng}`};
        }
      } catch { /* Manual positioning remains available offline. */ }
      return info;
    }
  });
  location=computed(()=>this.destinationInfo.hasValue()?this.destinationInfo.value().location:'');
  external=computed(()=>externalMapUrl(this.value(),this.point()?hotelPoint(this.value()):null));
  results=resource({
    params:()=>this.searchTerm(),
    loader:async({params,abortSignal}):Promise<Place[]>=>{
      const center=parseMapPoint(this.location());
      const near=this.zones()[0]?.contorno?.[0];
      const info=this.destinationInfo.hasValue()?this.destinationInfo.value():null;
      const url=new URL('https://photon.komoot.io/api/');
      url.searchParams.set('q',!center&&!near&&info?`${params}, ${info.name}`:params);
      url.searchParams.set('limit','7');
      if(center||near){
        url.searchParams.set('lat',String(center?.lat??near?.[0]));
        url.searchParams.set('lon',String(center?.lng??near?.[1]));
        url.searchParams.set('location_bias_scale','0.6');
      }
      const response=await fetch(url,{signal:AbortSignal.any([abortSignal,AbortSignal.timeout(12000)])});
      if(!response.ok)throw new Error('Búsqueda no disponible');
      const {features}:{features:Feature[]}=await response.json();
      return features.flatMap(({properties:p,geometry})=>{
        const [lng,lat]=geometry.coordinates;
        if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return [];
        const street=[p['street'],p['housenumber']].filter(Boolean).join(' ');
        const name=p['name']||street||p['city']||params;
        const address=[...new Set([street,p['district'],p['city'],p['state'],p['country']])]
          .filter(part=>part&&part!==name).join(', ');
        return [{name,address,point:[lat,lng] as Vertex}];
      });
    }
  });

  reset(){
    this.searchTerm.set(undefined);
    this.message.set('');
  }
  paste(event:ClipboardEvent){
    const text=event.clipboardData?.getData('text').trim();
    if(!text||(!hotelPoint(text)&&!externalMapUrl(text,null)))return;
    event.preventDefault();
    this.query.set(text);
    this.search();
  }
  search(){
    const text=this.query().trim();
    if(!text)return;
    const exact=hotelPoint(text);
    if(exact){this.select([exact.lat,exact.lng],text);return;}
    if(/^https?:|^www\./i.test(text)){
      if(!externalMapUrl(text,null)){this.message.set('Usa un enlace de Google Maps u OpenStreetMap.');return;}
      this.store(text);
      const view=parseMapPoint(text);
      if(view)this.map()?.locate([view.lat,view.lng]);
      return;
    }
    if(/^[\d\s.,+-]+$/.test(text)){this.message.set('Revisa las coordenadas. Usa latitud, longitud.');return;}
    this.searchTerm.set(text);
  }
  store(value:string){
    this.reset();
    this.query.set('');
    this.changed.emit({value,point:null});
  }
  select(point:Vertex,value?:string,focus=true){
    this.reset();
    this.query.set('');
    const exact:Vertex=[+point[0].toFixed(7),+point[1].toFixed(7)];
    this.changed.emit({point:exact,value:value??externalMapUrl('',{lat:exact[0],lng:exact[1]})!});
    if(focus)this.map()?.locate(exact);
  }
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {HOTEL_TIME_FIELDS} from '../src/app/features/hotels/models/hotel-editor-model.ts';
import {normalizarHorarios,resolverHorarios} from '../src/app/data/models/hotel-estancia.interface.ts';
import {parseTemplate} from '@angular/compiler';
import {QUOTE_COPY_STORAGE,copyGroups,isCopyStyle,isSummaryGroup,validCopyField} from '../supabase/functions/_shared/quote-copy.ts';
import {CIRCUITS_COPY} from '../supabase/functions/_shared/circuits-copy.ts';
import {PROMOTIONS_COPY} from '../supabase/functions/_shared/promotions-copy.ts';
import {HOME_COPY} from '../supabase/functions/_shared/home-copy.ts';
import {DESTINATION_COPY} from '../supabase/functions/_shared/destination-copy.ts';
import {HOTEL_COPY,hotelInheritsDestinationCopy} from '../supabase/functions/_shared/hotel-copy.ts';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const classCode=(path,name)=>ts.transpile(source(path).slice(source(path).indexOf('export class '+name)).replace('export class','class'),{target:ts.ScriptTarget.ES2022});
const signal=initial=>{let value=initial;return Object.assign(()=>value,{set:next=>value=next,update:fn=>value=fn(value)});};

function editor({allowed=true,loadError=false,saveError=false,hotelLoadError=false,hotelSaveError=false,textSaveError=false,published={},storage}={}){
  const writes=[];
  const hotelWrites=[];
  const settings={load:async()=>{if(loadError)throw new Error('No disponible');return {maxRooms:8,maxPeoplePerRoom:8,whatsAppHours:''};},save:async value=>{writes.push(value);if(saveError)throw new Error('Sin permiso');return value;}};
  const hotels={load:async()=>{if(hotelLoadError)throw new Error('Horarios no disponibles');return {check_in_desde:'15:00',check_out:'12:00'};},save:async value=>{hotelWrites.push(value);if(hotelSaveError)throw new Error('Error al guardar horarios');return normalizarHorarios(value)||{};}};
  const textWrites=[];
  const textSections=[];
  const errorToasts=[];
  const texts={loadOriginal:async section=>({version:{inicio:5,cotizacion:1,destino:9,hotel:3}[section],textos:published[section]??{}}),save:async (value,section)=>{
    textWrites.push(value);
    textSections.push(section);
    if(textSaveError)throw new Error('No se pudo traducir');
    return {...value,version:value.version+1};
  }};
  const dependencies=[settings,{hasPermission:()=>allowed},{success:()=>{},error:message=>errorToasts.push(message)},hotels,texts,{load:async()=>{},dirty:()=>false}];
  const code='const FooterDraft=null;'+classCode('src/app/features/configuration/general-settings/general-settings.ts','GeneralSettings');
   const groups={cotizacion:copyGroups(QUOTE_COPY_STORAGE),inicio:copyGroups(HOME_COPY),destino:copyGroups(DESTINATION_COPY),hotel:copyGroups(HOTEL_COPY),circuitos:copyGroups(CIRCUITS_COPY),promociones:copyGroups(PROMOTIONS_COPY)};
   const Editor=new Function('inject','signal','computed','protectUnsavedChanges','QuoteSettingsService','AuthService','TpToastService','HotelSettingsService','HOTEL_TIME_FIELDS','QuoteCopyService','TEXT_GROUPS','TEXT_SECTIONS','emptyDraft','validCopyField','isSummaryGroup','hotelInheritsDestinationCopy','sessionStorage','SELECTION_KEY',`${code};return GeneralSettings;`)(()=>dependencies.shift(),signal,fn=>fn,(dirty,busy)=>({sync(){},confirm:()=>!busy()&&!dirty()}),null,null,null,null,HOTEL_TIME_FIELDS,null,groups,Object.keys(groups),()=>({saved:null,textos:{},error:''}),validCopyField,isSummaryGroup,hotelInheritsDestinationCopy,storage,'test-settings-selection');
  return {page:new Editor(),writes,hotelWrites,textWrites,textSections,errorToasts};
}

test('reopening settings in the same browser tab restores the selected section, screen and quotation step',()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const {page}=editor({storage});
  page.selectTab('texts');
  page.selectTextScreen('destino');

  const {page:reloaded}=editor({storage});
  assert.equal(reloaded.tab(),'texts');
  assert.equal(reloaded.textScreen(),'destino');
  reloaded.selectTextScreen('cotizacion');
  reloaded.selectQuoteStep(2);

  const {page:reloadedQuote}=editor({storage});
  assert.equal(reloadedQuote.tab(),'texts');
  assert.equal(reloadedQuote.textScreen(),'cotizacion');
  assert.equal(reloadedQuote.quoteStep(),2);
  reloadedQuote.selectTab('hotels');
  assert.equal(editor({storage}).page.tab(),'hotels');
});

test('invalid selection data falls back to the default settings view',()=>{
  for(const value of ['{',JSON.stringify({tab:'missing',textScreen:'constructor',quoteStep:3})]){
    const {page}=editor({storage:{getItem:()=>value}});
    assert.equal(page.tab(),'quotes');
    assert.equal(page.textScreen(),'cotizacion');
    assert.equal(page.quoteStep(),0);
  }
});

test('quote copy saves a single nested block of overrides and leaves other settings alone',async()=>{
  const {page,textWrites,writes}=editor();await page.load();page.tab.set('texts');
  page.maxRooms.set(10);
  page.setText('cliente','telefono','Teléfono de contacto');
  page.setText('habitaciones','titulo','Cuarto');
  await page.save();
  assert.deepEqual(textWrites,[{version:1,textos:{cliente:{telefono:'Teléfono de contacto'},habitaciones:{titulo:'Cuarto'}}}]);
  assert.equal(page.textDirty(),false);
  assert.equal(page.quoteDirty(),true);
  assert.deepEqual(writes,[]);
});

test('quote copy rejects variables and shows a toast without discarding valid edits when translation fails',async()=>{
  const {page,textWrites,errorToasts}=editor({textSaveError:true});await page.load();page.tab.set('texts');
  page.setText('habitaciones','titulo','Habitación {numero}');await page.save();
  assert.equal(textWrites.length,0);
  page.setText('habitaciones','titulo','Estancia');await page.save();
  assert.deepEqual(errorToasts,['No se pudo traducir']);
  assert.equal(page.textError(),'');
  assert.equal(page.textValue('habitaciones','titulo','Habitación'),'Estancia');
  assert.equal(page.canDeactivate(),false);
});

test('Inicio and Cotizaciones retain separate drafts, versions and publication',async()=>{
  const {page,textWrites,textSections}=editor();
  await page.load();
  page.tab.set('texts');
  page.setText('cliente','telefono','Teléfono de contacto');
  page.textScreen.set('inicio');
  assert.equal(page.textDirty(),false);
  assert.equal(page.canDeactivate(),false);
  page.setText('destinos','enlace','Explorar destino');
  await page.load();
  await page.save();
  assert.deepEqual(textSections,['inicio']);
  assert.deepEqual(textWrites,[{version:5,textos:{destinos:{enlace:'Explorar destino'}}}]);
  assert.equal(page.savedTexts().version,6);
  page.textScreen.set('cotizacion');
  assert.equal(page.textValue('cliente','telefono','Teléfono'),'Teléfono de contacto');
  assert.equal(page.savedTexts().version,1);
  page.reset();
  assert.equal(page.canDeactivate(),true);
});

test('Destinos publishes only its draft and keeps the Inicio changes pending',async()=>{
  const {page,textWrites,textSections}=editor();
  await page.load();
  page.tab.set('texts');
  page.textScreen.set('inicio');
  page.setText('destinos','enlace','Explorar destino');
  page.textScreen.set('destino');
  page.setText('hoteles','tarjeta','Conocer hotel');
  await page.save();
  assert.deepEqual(textSections,['destino']);
  assert.deepEqual(textWrites,[{version:9,textos:{hoteles:{tarjeta:'Conocer hotel'}}}]);
  assert.equal(page.savedTexts().version,10);
  assert.equal(page.isTextDirty('inicio'),true);
});

test('Hoteles inherits published Destinos text, not its draft, and publishes separately',async()=>{
  const {page,textWrites,textSections}=editor({published:{destino:{ficha:{ubicacion:'Ver Mazatlán en el mapa'}}}});
  await page.load();
  page.tab.set('texts');
  page.textScreen.set('destino');
  page.setText('ficha','ubicacion','Destino sin publicar');
  page.textScreen.set('hotel');
  assert.equal(page.textValue('ficha','ubicacion',HOTEL_COPY.ficha.ubicacion),'Ver Mazatlán en el mapa');
  assert.equal(page.textDirty(),false);
  page.setText('informacion','titulo','Tu hotel');
  await page.save();
  page.setText('ficha','ubicacion','Ver tu hotel en el mapa');
  await page.save();
  page.setText('ficha','ubicacion','Ver Mazatlán en el mapa');
  await page.save();
  assert.deepEqual(textSections,['hotel','hotel','hotel']);
  assert.deepEqual(textWrites,[
    {version:3,textos:{informacion:{titulo:'Tu hotel'}}},
    {version:4,textos:{ficha:{ubicacion:'Ver tu hotel en el mapa'},informacion:{titulo:'Tu hotel'}}},
    {version:5,textos:{informacion:{titulo:'Tu hotel'}}},
  ]);
  assert.equal(page.isTextDirty('destino'),true);
});

test('general settings loads, saves both limits and clears the pending state',async()=>{
  const {page,writes}=editor();
  await page.load();
  assert.equal(page.maxRooms(),8);
  assert.equal(page.dirty(),false);
  page.maxRooms.set(10);page.maxPeoplePerRoom.set(12);
  assert.equal(page.canDeactivate(),false);
  await page.save();
  assert.deepEqual(writes,[{maxRooms:10,maxPeoplePerRoom:12,whatsAppHours:''}]);
  assert.equal(page.dirty(),false);
  assert.equal(page.canDeactivate(),true);
});

test('general settings rejects invalid values and unauthorized writes',async()=>{
  for(const value of [null,0,-1,1.5,NaN,Infinity,2147483648]){
    const {page,writes}=editor();await page.load();page.maxRooms.set(value);
    assert.equal(page.valid(),false);await page.save();assert.equal(writes.length,0);
  }
  const {page,writes}=editor({allowed:false});await page.load();page.maxRooms.set(10);await page.save();
  assert.equal(writes.length,0);
});

test('failed saves retain the draft for retry and discard restores the saved values',async()=>{
  const {page}=editor({saveError:true});await page.load();page.maxRooms.set(4);await page.save();
  assert.equal(page.error(),'Sin permiso');assert.equal(page.dirty(),true);assert.equal(page.maxRooms(),4);
  page.reset();assert.equal(page.maxRooms(),8);assert.equal(page.dirty(),false);assert.equal(page.error(),'');
});

test('failed loads cannot save uninitialized settings',async()=>{
  const {page,writes}=editor({loadError:true});await page.load();
  assert.equal(page.saved(),null);assert.equal(page.loading(),false);assert.equal(page.error(),'No disponible');
  await page.save();assert.equal(writes.length,0);
});

test('settings service updates only the singleton and rejects invalid values before calling the database',async()=>{
  const calls=[];
  const query={update(value){calls.push(['update',value]);return this;},eq(...args){calls.push(['eq',...args]);return this;},select(){return this;},single:async()=>({data:{max_habitaciones:10,max_personas_por_habitacion:12,horario_whatsapp:null},error:null})};
  const backend={client:{from(table){calls.push(['from',table]);return query;}}};
  const code=classCode('src/app/features/quotations/services/quote-settings.service.ts','QuoteSettingsService');
  const Service=new Function('inject','ClientService',`${code};return QuoteSettingsService;`)(()=>backend,null);
  const service=new Service();
  const previous={maxRooms:8,maxPeoplePerRoom:8,whatsAppHours:''};
  const next={...previous,maxRooms:10,maxPeoplePerRoom:12};
  await assert.rejects(service.save({...previous,maxRooms:0},previous));assert.equal(calls.length,0);
  assert.deepEqual(await service.save(next,previous),next);
  assert.deepEqual(calls,[['from','configuracion_cotizaciones'],['update',{max_habitaciones:10,max_personas_por_habitacion:12}],['eq','id',1]]);
  const hours='Lunes a viernes, 9:00 a 18:00 (hora del centro)';
  query.single=async()=>({data:{max_habitaciones:10,max_personas_por_habitacion:12,horario_whatsapp:hours},error:null});
  assert.deepEqual(await service.save({...next,whatsAppHours:` ${hours} `},next),{...next,whatsAppHours:hours});
  assert.deepEqual(calls[4],['update',{horario_whatsapp:hours}]);
  query.single=async()=>({data:{max_habitaciones:10,max_personas_por_habitacion:12,horario_whatsapp:null},error:null});
  assert.deepEqual(await service.save(next,{...next,whatsAppHours:hours}),next);
  assert.deepEqual(calls[7],['update',{horario_whatsapp:null}]);
  query.single=async()=>({data:null,error:{code:'42501'}});
  await assert.rejects(service.save(next,previous),/No pudimos guardar/);
});

for(const [section,defaults] of Object.entries({
  cotizacion:QUOTE_COPY_STORAGE,inicio:HOME_COPY,destino:DESTINATION_COPY,
  hotel:HOTEL_COPY,circuitos:CIRCUITS_COPY,promociones:PROMOTIONS_COPY,
})){
  test(`every editable text in ${section} can be cleared and saved`,async()=>{
    const {page,textWrites}=editor();
    await page.load();
    page.selectTab('texts');
    page.selectTextScreen(section);
    const expected={};
    for(const [group,fields] of Object.entries(defaults)){
      for(const key of Object.keys(fields)){
        if(isCopyStyle(group,key))continue;
        page.setText(group,key,'');
        (expected[group]??={})[key]='';
      }
    }
    assert.equal(page.textValid(),true);
    await page.save();
    assert.deepEqual(textWrites[0].textos,expected);
    assert.equal(page.textDirty(),false);
  });
}

test('titles and descriptions save as explicit empty overrides, including per-step summaries',async()=>{
  const {page,textWrites}=editor();
  await page.load();
  page.selectTab('texts');
  page.selectTextScreen('inicio');
  page.setText('principal','antetitulo','');
  page.setText('principal','descripcion','   ');
  page.setText('principal','titulo','');
  assert.equal(page.textValid(),true);
  await page.save();
  assert.deepEqual(textWrites[0].textos,{principal:{antetitulo:'',descripcion:'',titulo:''}});

  page.selectTextScreen('hotel');
  page.setText('informacion','antetitulo','');
  await page.save();
  assert.deepEqual(textWrites[1].textos,{informacion:{antetitulo:''}});
  assert.equal(page.textValue('informacion','antetitulo',HOTEL_COPY.informacion.antetitulo),'');
  page.selectTextScreen('cotizacion');
  page.setText('resumenCliente','titulo','');
  await page.save();
  assert.deepEqual(textWrites[2].textos,{resumenCliente:{titulo:''}});
});

test('editing WhatsApp hours participates in the quote settings save and discard flow',async()=>{
  const {page,writes}=editor();
  await page.load();
  page.whatsAppHours.set('Lunes a viernes, 9:00 a 18:00');
  assert.equal(page.activeDirty(),true);
  await page.save();
  assert.equal(writes[0].whatsAppHours,'Lunes a viernes, 9:00 a 18:00');
  page.whatsAppHours.set('');
  assert.equal(page.activeDirty(),true);
  page.reset();
  assert.equal(page.whatsAppHours(),writes[0].whatsAppHours);
  assert.equal(page.activeDirty(),false);
});

test('configuration management is admin-only even if another role claims the permission',()=>{
  const authSource=source('src/app/core/services/auth.service.ts');
  const code=ts.transpile(authSource.slice(authSource.indexOf('export class AuthService'),authSource.indexOf('export const authGuard')).replace('export class','class'),{target:ts.ScriptTarget.ES2022});
  const dependencies={
    ClientService:{client:{auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}}},
    Router:{},
    DOCUMENT:{defaultView:null},
    DestroyRef:{onDestroy(){}},
  };
  const names=Object.keys(dependencies);
  const Auth=new Function('inject','signal',...names,`${code};return AuthService;`)(
    name=>dependencies[name],signal,...names);
  const auth=new Auth();
  auth.identity.set({role:'cotizador',permissions:['configuracion.manage','cotizaciones.view']});
  assert.equal(auth.hasPermission('configuracion.manage'),false);
  assert.equal(auth.hasPermission('cotizaciones.view'),true);
  auth.identity.set({role:'admin',permissions:[]});assert.equal(auth.hasPermission('configuracion.manage'),true);
});

test('hotel settings save independently, preserve drafts across sections and allow clearing defaults',async()=>{
  const {page,writes,hotelWrites}=editor();await page.load();
  page.maxRooms.set(10);
  page.tab.set('hotels');page.setHour('check_in_desde','16:00');
  assert.equal(page.canDeactivate(),false);
  await page.save();
  assert.deepEqual(hotelWrites,[{check_in_desde:'16:00',check_out:'12:00'}]);
  assert.deepEqual(writes,[]);
  assert.equal(page.hotelDirty(),false);assert.equal(page.dirty(),true);
  assert.equal(page.maxRooms(),10);
  page.tab.set('quotes');await page.save();assert.equal(page.dirty(),false);
  page.tab.set('hotels');page.setHour('check_in_desde','');page.setHour('check_out','');
  await page.save();assert.deepEqual(page.savedHours(),{});assert.equal(page.dirty(),false);
});

test('hotel icon changes save independently and restoring the original removes the override',async()=>{
  const {page,textWrites}=editor();
  await page.load();
  page.selectTab('texts');
  page.selectTextScreen('hotel');
  page.setText('informacion','iconoHorarios','calendar:26:#00785c');
  await page.save();
  assert.deepEqual(textWrites[0].textos,{informacion:{iconoHorarios:'calendar:26:#00785c'}});
  page.setText('informacion','iconoHorarios',HOTEL_COPY.informacion.iconoHorarios);
  await page.save();
  assert.deepEqual(textWrites[1].textos,{});
});

test('hotel save failure retains draft and discard restores only the active section',async()=>{
  const {page}=editor({hotelSaveError:true});await page.load();
  page.maxRooms.set(10);page.tab.set('hotels');page.setHour('check_out','11:00');
  await page.save();
  assert.equal(page.hotelError(),'Error al guardar horarios');assert.equal(page.hotelDirty(),true);
  page.reset();assert.equal(page.hours().check_out,'12:00');assert.equal(page.maxRooms(),10);
  assert.equal(page.hotelError(),'');assert.equal(page.dirty(),true);
});

test('hotel failures do not block quote settings and retries preserve other drafts',async()=>{
  const {page,writes}=editor({hotelLoadError:true});await page.load();
  assert.equal(page.savedHours(),null);assert.equal(page.hotelError(),'Horarios no disponibles');
  page.maxRooms.set(10);await page.load();assert.equal(page.maxRooms(),10);
  await page.save();assert.equal(writes.length,1);
});

test('hotel settings reject malformed times and unauthorized saves',async()=>{
  for(const value of ['25:00','12:60','9:00','invalid']){
    const {page,hotelWrites}=editor();await page.load();page.tab.set('hotels');page.setHour('check_out',value);
    assert.equal(page.activeValid(),false);await page.save();assert.equal(hotelWrites.length,0);
  }
  const {page,hotelWrites}=editor({allowed:false});await page.load();page.tab.set('hotels');page.setHour('check_out','11:00');
  await page.save();assert.equal(hotelWrites.length,0);
});

test('hotel service updates only general hours, preserves texts and writes null when cleared',async()=>{
  const calls=[];
  let stored={check_in_desde:'15:00'};
  const query={update(value){calls.push(['update',value]);stored=value.horarios;return this;},eq(...args){calls.push(['eq',...args]);return this;},select(){return this;},single:async()=>({data:{horarios:stored},error:null})};
  const backend={client:{from(table){calls.push(['from',table]);return query;}}};
  const code=classCode('src/app/features/configuration/services/hotel-settings.service.ts','HotelSettingsService');
  const Service=new Function('inject','ClientService','normalizarHorarios',`${code};return HotelSettingsService;`)(()=>backend,null,normalizarHorarios);
  const service=new Service();
  assert.deepEqual(await service.load(),{check_in_desde:'15:00'});
  calls.length=0;
  await assert.rejects(service.save({check_out:'29:00'}));assert.equal(calls.length,0);
  assert.deepEqual(await service.save({check_out:'11:00'}),{check_out:'11:00'});
  assert.deepEqual(calls,[['from','configuracion_hoteles'],['update',{horarios:{check_out:'11:00'}}],['eq','id',1]]);
  await service.save({check_out:''});assert.equal(stored,null);
  query.single=async()=>({data:null,error:{code:'42501'}});
  await assert.rejects(service.save({check_out:'11:00'}),/No pudimos guardar/);
});

test('hotel overrides take priority per field without losing other general defaults',()=>{
  assert.deepEqual(resolverHorarios({check_in_desde:'16:00'},{check_in_desde:'15:00',check_out:'12:00'}),{check_in_desde:'16:00',check_out:'12:00'});
});

test('general settings template has destination-style sections without a content language selector',()=>{
  const template=source('src/app/features/configuration/general-settings/general-settings.html');
  assert.equal(parseTemplate(template,'general-settings.html').errors,null);
  assert.match(template,/settings-header-actions/);assert.match(template,/settings-tabs/);
  assert.doesNotMatch(template,/tp-language-menu|Idioma del contenido/);
});

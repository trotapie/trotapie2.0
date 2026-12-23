import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTemplate} from '@angular/compiler';
import ts from 'typescript';
import {HOTEL_COPY,HOTEL_COPY_STORAGE,hotelInheritsDestinationCopy} from '../supabase/functions/_shared/hotel-copy.ts';
import {changedCopy,cleanCopy,copyGroups,mergeCopyTranslations,parseCopyIcon} from '../supabase/functions/_shared/quote-copy.ts';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const page='src/app/features/public/explore/public';
const information='src/app/features/hotels/components/hotel-information/hotel-information';

test('Hoteles uses a data-driven eyebrow and disables real actions in the preview',()=>{
  assert.deepEqual(copyGroups(HOTEL_COPY).flatMap(({key,fields})=>fields.map(field=>`${key}.${field.key}`)),[
    'ficha.descripcion','ficha.cotizar','ficha.notaCotizacion','ficha.ubicacion',
    'informacion.antetitulo','informacion.titulo','informacion.horarios','informacion.elHotel','informacion.amenidades',
    'informacion.ubicacion','informacion.compartir','informacion.cotizar',
    'informacion.iconoHorarios','informacion.iconoHotel','informacion.iconoAmenidades',
    'informacion.planesAlimentos','informacion.iconoPlanesAlimentos',
  ]);
  const legacy = {ficha:{antetitulo:'Otro antetítulo'}};
  assert.deepEqual(cleanCopy(legacy,HOTEL_COPY_STORAGE),legacy);
  assert.throws(()=>cleanCopy({ficha:{nombre:'Otro hotel'}},HOTEL_COPY));
  const customTabs={informacion:{horarios:'Horarios de llegada',elHotel:'Sobre el hotel',amenidades:'Servicios'}};
  assert.deepEqual(cleanCopy(customTabs,HOTEL_COPY_STORAGE),customTabs);
  for(const path of [page,information]) assert.equal(parseTemplate(read(path+'.html'),path).errors,null);
  assert.match(read(page+'.html'),/class="hotel-photo-gallery"[^>]+\[inert\]="!!hotelEditor\(\)"/);
  assert.match(read(page+'.html'),/class="hotel-quote-note"[\s\S]*?hotelLabel; context:\{key:'notaCotizacion'/);
  const informationTemplate=read(information+'.html');
  assert.match(informationTemplate,/\*ngTemplateOutlet="copyEditor\(\); context:copyField\(tab.copyKey\)"/);
  assert.match(informationTemplate,/@if \(copyEditor\(\)\) \{\s*<span class="accordion-preview"[\s\S]*?@else \{\s*<button[^>]+\(click\)="select\(tab.key\)"/);
  assert.match(read(information+'.html'),/\(click\)="share\(\)"[\s\S]*?\[routerLink\]="\['\/solicitar', hotel\(\)\.id\]"/);
});

test('hotel icons are validated and preserved across languages without translation',()=>{
  const next={informacion:{iconoHorarios:'calendar:28:#00785c',iconoHotel:'home:16:auto',iconoAmenidades:'heart:32:#bb3658'}};
  assert.deepEqual(cleanCopy(next,HOTEL_COPY_STORAGE),next);
  assert.deepEqual(changedCopy({},next),{});
  assert.deepEqual(mergeCopyTranslations(next,{},{},{}),next);
  for(const value of ['unknown:20:auto','clock:38:auto','star:20:url(test)','star:16:#abc','<svg>']){
    assert.equal(parseCopyIcon(value),null);
    assert.throws(()=>cleanCopy({informacion:{iconoHotel:value}},HOTEL_COPY_STORAGE));
  }
});

test('custom SVG icons store only validated drawing data',()=>{
  const path={d:'M0 0L10 10',fill:'none',stroke:'#123456',strokeWidth:'2',lineCap:'round',lineJoin:null,fillRule:null};
  const svg=(overrides={})=>'svg:22:auto:'+JSON.stringify({viewBox:'0 0 24 24',paths:[{...path,...overrides}]});
  const next={informacion:{iconoHorarios:svg(),iconoPlanesAlimentos:svg()}};
  assert.deepEqual(parseCopyIcon(svg()).drawing.paths,[path]);
  assert.deepEqual(cleanCopy(next,HOTEL_COPY_STORAGE),next);
  assert.deepEqual(changedCopy({},next),{});
  assert.deepEqual(mergeCopyTranslations(next,{},{},{}),next);
  for(const bad of [{d:'<script/>'},{fill:'url(https://example.com)'},{onload:'x'},{strokeWidth:'1em'}]){
    assert.throws(()=>cleanCopy({informacion:{iconoHotel:svg(bad)}},HOTEL_COPY_STORAGE));
  }
});

test('public hotel copy waits for active-language reads and falls back per field',()=>{
  const source=read(page+'.ts');
  const methods=source.slice(source.indexOf('  hotelText('),source.indexOf('  imageError('));
  const code=ts.transpile(`class Page {${methods}}`,{target:ts.ScriptTarget.ES2022});
  const Page=new Function('HOTEL_COPY','hotelInheritsDestinationCopy',`${code};return Page;`)(HOTEL_COPY,hotelInheritsDestinationCopy);
  const hotel=Object.assign(new Page(),{
    hotelCopy:()=>({ficha:{cotizar:'Custom hotel quote'}}),
    destinationCopy:()=>({ficha:{ubicacion:'Destination map',descripcion:'Never used'}}),
    text:(_es,en)=>en,
  });
  assert.equal(hotel.hotelText('descripcion','Default description'),'Default description');
  assert.equal(hotel.hotelText('ubicacion','View location'),'Destination map');
  assert.equal(hotel.hotelText('cotizar','Request a quote'),'Custom hotel quote');
  assert.match(source,/this\.hotelSnapshot\(\)\?\.language!==this\.data\.language\.language\(\)/);
  assert.match(source,/copyPending = computed\(\(\)=>.*destinationCopyPending\(\) \|\| this\.hotelCopyPending\(\)/);
  assert.match(source,/loadLanguage\(language,'hotel'\)\.then\(resolve,\(\)=>resolve\(\{\}\)\)/);
});

test('hotel loader covers the entire content until both copy and hotel data are ready',()=>{
  assert.match(read(page+'.ts'),/\(\(this\.mode==='hotel' \|\| this\.isCopyPreview\(\)\) && this\.loading\(\)\)/);
  assert.match(read(page+'.scss'),/\.home-copy-pending\{visibility:hidden;opacity:0\}/);
  assert.match(read(page+'.html'),/\[class\.home-copy-pending\]="copyPending\(\)"\s+\[inert\]="copyPending\(\)"/);
});

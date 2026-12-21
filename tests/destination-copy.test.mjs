import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTemplate} from '@angular/compiler';
import {DESTINATION_COPY} from '../supabase/functions/_shared/destination-copy.ts';
import {cleanCopy,copyGroups} from '../supabase/functions/_shared/quote-copy.ts';
import {destinationDetailHeading} from '../src/app/features/destinations/utils/destination-detail-heading.ts';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const page='src/app/features/public/explore/public';
const hotels='src/app/features/hotels/components/hotel-suggestions/hotel-suggestions';

test('Destinos accepts the existing copy keys and shares one editable label across all hotel cards',()=>{
  assert.deepEqual(copyGroups(DESTINATION_COPY).flatMap(({key,fields})=>fields.map(field=>`${key}.${field.key}`)),[
    'ficha.antetitulo','ficha.ubicacion','hoteles.antetitulo','hoteles.titulo','hoteles.descripcion','hoteles.tarjeta','hoteles.verMas',
  ]);
  assert.throws(()=>cleanCopy({ficha:{nombre:'Otro nombre'}},DESTINATION_COPY));
  assert.throws(()=>cleanCopy({hoteles:{opciones:'Otro contador'}},DESTINATION_COPY));
  for(const path of [page,hotels]) assert.equal(parseTemplate(read(path+'.html'),path).errors,null);
  assert.match(read(hotels+'.html'),/@for \(record of page\(\)\.items; track record\.id\)[\s\S]*?\[label\]="hotelText\('tarjeta', 'View hotel'\)"[\s\S]*?\[labelTemplate\]="copyEditor\(\)\?cardLabel:null"/);
});

test('Public destination and hotel details wait for the shared texts in the active language',()=>{
  const source=read(page+'.ts');
  assert.match(source,/usesDestinationCopy\(\)\{return !this\.isCopyPreview\(\) && \(this\.mode==='destino' \|\| this\.mode==='hotel'\);\}/);
  assert.match(source,/if\(!this\.usesDestinationCopy\(\)\)return;\s+const language=this\.data\.language\.language\(\);[\s\S]*?loadLanguage\(language,'destino'\)\.then\(resolve,\(\)=>resolve\(\{\}\)\)/);
  assert.match(source,/this\.destinationSnapshot\(\)\?\.language!==this\.data\.language\.language\(\)/);
  const template=read(page+'.html');
  assert.match(template,/@else if \(destinationEyebrow\(\); as location\)/);
  assert.match(template,/\(click\)="mapOpen\.set\(true\)"\s*>\s*<tp-copy \[tpCopy\]="mode === 'hotel' \? hotelText\('ubicacion','View location'\) : destinationText\('ubicacion', 'View location'\)"/);
  assert.match(read(hotels+'.html'),/\[routerLink\]="\['\/hoteles', destinationId\(\)\]"/);
});

test('Destination headings use tourism copy for the matching destination and recorded geography for others',()=>{
  const record=(slug,area,country,iso2)=>({slug,division:{slug:area,nombre:area,pais:{nombre:country,iso2,region:{nombre:'América'}}},tipo:null});
  assert.equal(destinationDetailHeading(record('mazatlan','sinaloa','México','MX')).region[0],'Pacífico');
  assert.equal(destinationDetailHeading(record('mazatlan','guerrero','México','MX')).region[0],'América');
  assert.equal(destinationDetailHeading(record('leon-de-los-aldama','guanajuato','México','MX')).category,'ciudades-coloniales');
  assert.equal(destinationDetailHeading(record('queretaro','chiapas','México','MX')).place,'Querétaro');
  assert.equal(destinationDetailHeading(record('cancun-y-alrededores','quintana-roo','México','MX')).hotels[0],'Hoteles cerca de Cancún');
  assert.equal(destinationDetailHeading(record('nuevo-vallarta','nayarit','México','MX')).hotels[0],'Hoteles en Riviera Nayarit');
  const quimbaya=destinationDetailHeading(record('quimbaya','quindio-department','Colombia','CO'));
  assert.equal(quimbaya.place,'Colombia');
  assert.equal(quimbaya.international,true);
  assert.equal(quimbaya.hotels[0],'Hoteles en el Eje Cafetero');
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {parseTemplate} from '@angular/compiler';
import {HOME_COPY,homeAllowsEmptyCopy} from '../supabase/functions/_shared/home-copy.ts';
import {DESTINATION_COPY} from '../supabase/functions/_shared/destination-copy.ts';
import {HOTEL_COPY_STORAGE,hotelAllowsEmptyCopy} from '../supabase/functions/_shared/hotel-copy.ts';
import {PROMOTIONS_COPY} from '../supabase/functions/_shared/promotions-copy.ts';
import {CIRCUITS_COPY} from '../supabase/functions/_shared/circuits-copy.ts';
import {changedCopy,cleanCopy,COPY_LANGUAGES,copyGroups,isSummaryColor,mergeCopyTranslations,QUOTE_COPY_STORAGE,readStoredCopy,validCopyText} from '../supabase/functions/_shared/quote-copy.ts';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const publicPath='src/app/features/public/explore/public';

test('Inicio exposes exactly the fields from the ticket and shares the card label',()=>{
  const expected=[
    'principal.antetitulo','principal.titulo','principal.descripcion','principal.boton','principal.cotizar','principal.nota',
    'carrusel.titulo','destinos.antetitulo','destinos.titulo','destinos.descripcion',
    'destinos.enlace','filtros.experiencia','filtros.mexico','filtros.mundo',
  ];
  assert.deepEqual(copyGroups(HOME_COPY).flatMap(({key,fields})=>fields.map(field=>`${key}.${field.key}`)),expected);
  const template=read(publicPath+'.html');
  assert.equal(parseTemplate(template,publicPath+'.html').errors,null);
  assert.doesNotMatch(template,/carrusel','antetitulo|carouselEyebrow/);
  assert.match(template,/\[headline\]="homeText\('carrusel','titulo'/);
  assert.match(template,/@for \(record of homeCards\(\); track record.id\)[\s\S]*?\[labelTemplate\]="homeEditor\(\)\?destinationLabel:null"/);
  assert.match(template,/#destinationLabel[^>]*>[\s\S]*?homeField\('destinos','enlace'\)/);
  assert.throws(()=>cleanCopy({filtros:{playas:'Otras playas'}},HOME_COPY));
  assert.throws(()=>cleanCopy({principal:{ubicacion:'Otra ubicación'}},HOME_COPY));
  assert.throws(()=>cleanCopy({principal:{titulo:'Inicio'}},QUOTE_COPY));
});

test('Inicio shows published text first, waits on language changes, and falls back per field',()=>{
  const source=read(publicPath+'.ts');
  const methods=source.slice(source.indexOf('  homeField<'),source.indexOf('  imageError('));
  const code=ts.transpile(`class Page {${methods}}`,{target:ts.ScriptTarget.ES2022});
  const Page=new Function('HOME_COPY',`${code};return Page;`)(HOME_COPY);
  let pending=true;
  const page=Object.assign(new Page(),{
    mode:'home', homeEditor:()=>null, homeCopyPending:()=>pending,
    homeSnapshot:()=>({language:'en',textos:{principal:{titulo:'Your published headline',descripcion:''}}}),
    text:(_spanish,english)=>english,
  });
  assert.equal(page.homeText('principal','titulo','Fallback headline'),'');
  pending=false;
  assert.equal(page.homeText('principal','titulo','Fallback headline'),'Your published headline');
  assert.equal(page.homeText('principal','descripcion','Fallback description'),'');
  assert.equal(page.homeText('filtros','mexico','Mexico'),'Mexico');
  page.mode='destinos';
  assert.equal(page.homeText('principal','titulo','Fallback headline'),'Fallback headline');
  assert.match(source,/loadLanguage\(language,'inicio'\)\.then\(resolve,\(\)=>resolve\(\{\}\)\)/);
});

test('the inline editor commits the draft on Enter and restores the previous value on Escape',()=>{
  const source=read('src/app/features/configuration/inline-copy/inline-copy.ts');
  const methods=source.slice(source.indexOf('  edit()'),source.indexOf('  private focus('));
  const code=ts.transpile(`class Editor {${methods}}`,{target:ts.ScriptTarget.ES2022});
  const Editor=new Function(`${code};return Editor;`)();
  let value='Tu próximo destino', editing=null, focused='';
  const editor=Object.assign(new Editor(),{
    value:()=>value,busy:()=>false,valid:validCopyText,
    editing:Object.assign(()=>editing,{set:next=>editing=next}),
    valueChanged:{emit:next=>value=next},focus:selector=>focused=selector,
  });
  const key=key=>({key,preventDefault(){}});
  editor.edit();
  assert.equal(focused,'textarea');
  editor.update('  Elige tu viaje ');
  editor.onKey(key('Enter'));
  assert.equal(value,'Elige tu viaje');
  assert.equal(focused,'button');
  editor.edit();
  editor.update('Prueba');
  editor.onKey(key('Escape'));
  assert.equal(value,'Elige tu viaje');
  assert.equal(editing,null);
});

for (const [section,group,updatedKey,sharedGroup,sharedKey] of [
  ['inicio','principal','titulo','destinos','enlace'],
  ['destino','ficha','antetitulo','hoteles','tarjeta'],
  ['hotel','ficha','descripcion','informacion','cotizar'],
  ['promociones','encabezado','apoyo','sin_ofertas','boton'],
  ['circuitos','encabezado','apoyo','sin_circuitos','boton'],
  ['cotizacion','resumenCliente','titulo','resumenDestino','titulo'],
]) {
test(`the Edge Function publishes ${section} in one batch, or leaves it unchanged on failure`,async()=>{
  const source=read('supabase/functions/guardar-textos-cotizacion/index.ts');
  const code=ts.transpile(source.slice(source.indexOf('const sections')), {target:ts.ScriptTarget.ES2022});
  let handler, allowed=true, incomplete=false;
  const reads=[], batches=[], publishes=[];
  const old={[group]:{[updatedKey]:'Texto anterior'},[sharedGroup]:{[sharedKey]:'Texto compartido'}};
  const next={...old,[group]:{[updatedKey]:'Un nuevo viaje'}};
  const user={auth:{getUser:async()=>({data:{user:{id:'admin'}}})},rpc:async()=>({data:allowed})};
  const backend={
    from(table){return {select(){return this;},eq(column,section){
      reads.push([table,column,section]);
      if(table==='textos_configurables')return {single:async()=>({data:{version:3,textos:{...old,retired:{label:'Anterior'}}}})};
      return Promise.resolve({data:COPY_LANGUAGES.map(idioma=>({idioma,textos:{[group]:{[updatedKey]:'Old'},[sharedGroup]:{[sharedKey]:'Existing'},retired:{label:'Old'}}}))});
    }};},
    rpc:async (...args)=>{publishes.push(args);return {data:4};},
  };
  const deno={serve:fn=>handler=fn,env:{get:()=> 'mock'}};
  const translate=async (_url,{body})=>{
    batches.push(JSON.parse(body));
    return Response.json({ok:true,traducciones:Object.fromEntries(
      COPY_LANGUAGES.filter(lang=>!incomplete||lang!=='de').map(lang=>[lang,Object.fromEntries(
        Object.entries(JSON.parse(body).textos).map(([group,fields])=>[
          group,Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,`${lang}: ${value}`])),
        ])
      )])
    )});
  };
   new Function('Deno','createClient','fetch','changedCopy','cleanCopy','COPY_LANGUAGES','isSummaryColor','mergeCopyTranslations','QUOTE_COPY_STORAGE','readStoredCopy','HOME_COPY','homeAllowsEmptyCopy','DESTINATION_COPY','HOTEL_COPY_STORAGE','hotelAllowsEmptyCopy','PROMOTIONS_COPY','CIRCUITS_COPY',code)(
     deno,(_url,_key,options)=>options?user:backend,translate,changedCopy,cleanCopy,COPY_LANGUAGES,isSummaryColor,mergeCopyTranslations,QUOTE_COPY_STORAGE,readStoredCopy,HOME_COPY,homeAllowsEmptyCopy,DESTINATION_COPY,HOTEL_COPY_STORAGE,hotelAllowsEmptyCopy,PROMOTIONS_COPY,CIRCUITS_COPY,
  );
  const save=(textos=next)=>handler(new Request('http://localhost',{method:'POST',headers:{Authorization:'Bearer mock'},body:JSON.stringify({seccion:section,version:3,textos})}));
  assert.equal((await save()).status,200);
  assert.ok(reads.every(([,column,value])=>column==='seccion'&&value===section));
  assert.equal(batches.length,1);
  assert.deepEqual(batches[0].textos,{[group]:{[updatedKey]:'Un nuevo viaje'}});
  assert.equal(publishes[0][0],`publicar_textos_${section}`);
  assert.equal(publishes[0][1].p_traducciones.en[sharedGroup][sharedKey],'Existing');
  incomplete=true;
  assert.equal((await save()).status,502);
  assert.equal(publishes.length,1);
   assert.equal((await save({cliente:{campoDesconocido:'No permitido'}})).status,400);
  const optional = section==='hotel' ? {informacion:{antetitulo:''}} :
    section==='inicio' ? {principal:{antetitulo:'',descripcion:''}} : null;
  if(optional){
    const submitted=structuredClone(old);
    for(const [group,fields] of Object.entries(optional)) Object.assign(submitted[group]??={},fields);
    assert.equal((await save(submitted)).status,200);
    assert.deepEqual(publishes.at(-1)[1].p_textos,submitted);
    for(const language of COPY_LANGUAGES){
      for(const [group,fields] of Object.entries(optional)){
        for(const key of Object.keys(fields)) assert.equal(publishes.at(-1)[1].p_traducciones[language][group][key],'');
      }
    }
  }
   allowed=false;
  assert.equal((await save()).status,403);
   assert.equal(batches.length,2);
   if(section==='cotizacion'){
     allowed=true;
     const colors={resumenCliente:{fondo:'#234567'},resumenDestino:{colorTitulo:'#505050'}};
     assert.equal((await save(colors)).status,200);
     assert.equal(batches.length,2);
     for(const language of COPY_LANGUAGES)assert.deepEqual(publishes.at(-1)[1].p_traducciones[language],colors);
     assert.equal((await save({resumenCliente:{fondo:'verde'}})).status,400);
   }
  if(section==='hotel'){
    allowed=true;
    incomplete=false;
    const request={ficha:{notaCotizacion:'Gratis y sin compromiso prueba.'},informacion:{antetitulo:''}};
    assert.equal((await save(request)).status,200);
    assert.deepEqual(batches.at(-1).textos,{ficha:request.ficha});
    assert.deepEqual(publishes.at(-1)[1].p_textos,request);
    for(const language of COPY_LANGUAGES){
      assert.equal(publishes.at(-1)[1].p_traducciones[language].informacion.antetitulo,'');
      assert.equal(publishes.at(-1)[1].p_traducciones[language].ficha.notaCotizacion,`${language}: Gratis y sin compromiso prueba.`);
    }
  }
});
}

test('the Edge Function translates the regime title and description in one batch', async () => {
  const source = read('supabase/functions/guardar-textos-cotizacion/index.ts');
  const code = ts.transpile(source.slice(source.indexOf('const sections')), {target:ts.ScriptTarget.ES2022});
  let handler, allowed = true, incomplete = false;
  const batches = [];
  const user = {
    auth: {getUser: async () => ({data: {user: {id: 'admin'}}})},
    rpc: async name => {
      assert.equal(name, 'es_administrador_actual');
      return {data: allowed};
    },
  };
  const deno = {serve: fn => handler = fn, env: {get: () => 'mock'}};
  const translate = async (_url, {body}) => {
    const payload = JSON.parse(body);
    batches.push(payload);
    return Response.json({ok: true, traducciones: Object.fromEntries(COPY_LANGUAGES.map(lang => [
      lang, {regimen: Object.fromEntries(Object.entries(payload.textos.regimen)
        .filter(([index]) => !(incomplete && lang === 'de' && index === '2'))
        .map(([index, text]) => [index, `${lang}: ${text}`]))},
    ]))});
  };
   new Function('Deno','createClient','fetch','COPY_LANGUAGES','QUOTE_COPY_STORAGE','HOME_COPY','homeAllowsEmptyCopy','DESTINATION_COPY','HOTEL_COPY_STORAGE','hotelAllowsEmptyCopy','PROMOTIONS_COPY','CIRCUITS_COPY',code)(
    deno, (_url, _key, options) => {
      assert.ok(options, 'translation must not use a database service role');
      return user;
     }, translate, COPY_LANGUAGES, QUOTE_COPY_STORAGE, HOME_COPY, homeAllowsEmptyCopy, DESTINATION_COPY, HOTEL_COPY_STORAGE, hotelAllowsEmptyCopy, PROMOTIONS_COPY, CIRCUITS_COPY,
  );

  const fragments = ['Alojamiento y Desayuno', 'La tarifa incluye el desayuno.', 'Desayuno Americano', 'Desayuno Buffet', 'Desayuno Continental'];
  const request = (fragmentos = fragments) => handler(new Request('http://localhost', {
    method: 'POST',
    headers: {Authorization: 'Bearer mock'},
    body: JSON.stringify({accion: 'traducir_regimen', fragmentos}),
  }));
  const response = await request();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {traducciones: Object.fromEntries(
    COPY_LANGUAGES.map(lang => [lang, fragments.map(text => `${lang}: ${text}`)]),
  )});
  assert.equal(batches.length, 1);
  assert.deepEqual(Object.values(batches[0].textos.regimen), fragments);
  assert.equal((await request([''])).status, 400);
  allowed = false;
  assert.equal((await request()).status, 403);
  assert.equal(batches.length, 1);
  allowed = true;
  incomplete = true;
  assert.equal((await request()).status, 502);
  assert.equal(batches.length, 2);
});

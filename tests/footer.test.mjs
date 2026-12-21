import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {FOOTER_DEFAULTS, SOCIALS, footerError, pickDestinations, validLink, pdfError, translatedFields} from '../supabase/functions/_shared/footer.ts';
import {COPY_LANGUAGES} from '../supabase/functions/_shared/quote-copy.ts';

const items=Array.from({length:10},(_,i)=>({id:i+1,nombre:`Destino ${i+1}`}));
const ids=(options,seed=1)=>pickDestinations({...FOOTER_DEFAULTS,...options},items,seed).map(d=>d.id);
test('footer rotates four distinct destinations, stable within the session',()=>{
  assert.equal(new Set(ids({})).size,4);
  assert.deepEqual(ids({}),ids({}));
  assert.notDeepEqual(ids({}),ids({},100));
  assert.deepEqual(ids({showPopular:false}),[]);
  assert.deepEqual(ids({pool:[1,3,99]}).sort(),[1,3]);
});
test('manual and mixed selections respect order, availability and the eligible pool',()=>{
  assert.deepEqual(ids({mode:'manual',pinned:[8,23,2]}),[8,2]);
  assert.deepEqual(ids({mode:'mixed',pinned:[7,3],pool:[7,3,1]}),[7,3,1]);
  assert.ok(footerError({...FOOTER_DEFAULTS,mode:'mixed',count:1,pinned:[3]}));
  assert.ok(footerError({...FOOTER_DEFAULTS,pinned:[2,2]}));
  assert.ok(footerError({...FOOTER_DEFAULTS,count:0}));
});
test('only valid HTTP(S) or empty social links are accepted',()=>{
  assert.deepEqual(SOCIALS.map(s=>s.key),['x','youtube','instagram','facebook','tiktok']);
  assert.equal(footerError({...FOOTER_DEFAULTS,x:''}),'');
  for(const link of ['javascript:alert(1)','https://','not a url','//bad','https://user@host']){
    assert.equal(validLink(link),false);
    assert.ok(footerError({...FOOTER_DEFAULTS,facebook:link}));
  }
});
const pdf=new File(['%PDF-1.7\nexample\n%%EOF'], 'documento.pdf',{type:'application/pdf'});
test('admin keeps the draft after a failed upload, supports discard and updates after retry',async()=>{
  const src=readFileSync(new URL('../src/app/features/configuration/footer-editor/footer-draft.ts',import.meta.url),'utf8');
  const js=ts.transpile(src.slice(src.indexOf('export class')).replace('export class','class'),{target:ts.ScriptTarget.ES2022});
  const signal=initial=>{let value=initial;return Object.assign(()=>value,{set:v=>value=v,update:fn=>value=fn(value)});};
  let fail=true;
  const service={
    load:async()=>({config:{},version:1}),destinations:async()=>items,seed:()=>1,
    async save(version,config,file){
      assert.equal(file,pdf);
      if(fail)throw new Error('Error al subir');
      return {config,version:version+1};
    }
  };
  const deps={inject:()=>service,FooterService:null,signal,computed:fn=>fn,FOOTER_DEFAULTS,pdfError,footerError,pickDestinations};
  const Draft=new Function(...Object.keys(deps),`${js};return FooterDraft;`)(...Object.values(deps));
  const draft=new Draft();
  await draft.load();
  await draft.choose(pdf);
  assert.equal(draft.dirty(),true);
  draft.reset();
  assert.equal(draft.dirty(),false);
  assert.equal(draft.pdf(),null);
  draft.change('x','');
  await draft.choose(pdf);
  await assert.rejects(draft.save(),/Error al subir/);
  assert.equal(draft.pdf(),pdf);
  assert.equal(draft.preview().config.x,'');
  fail=false;
  await draft.save();
  assert.equal(draft.saved().version,2);
  assert.equal(draft.dirty(),false);
  assert.equal(draft.pdf(),null);
});
test('PDF header, end marker and upload limit are checked',async()=>{
  assert.equal(await pdfError(pdf),'');
  for(const invalid of [new Blob(['hello']),new Blob(['%PDF-1.7']),new Blob([new Uint8Array(5242881)])]){
    assert.ok(await pdfError(invalid));
  }
});

const source=readFileSync(new URL('../supabase/functions/guardar-textos-cotizacion/index.ts',import.meta.url),'utf8');
const code=ts.transpile(source.slice(source.indexOf('const sections')),{target:ts.ScriptTarget.ES2022});
function server({allowed=true,failUpload=false,conflict=false}={}){
  const uploads=[],writes=[],removed=[],batches=[];
  let handler;
  const old={version:2,config:{},translations:{},privacy_path:'aviso-privacidad.pdf'};
  const user={auth:{getUser:async()=>({data:{user:{id:'1'}}})},rpc:async()=>({data:allowed})};
  const admin={
    storage:{from(bucket){
      assert.equal(bucket,'Public-docs');
      return {upload:async path=>{uploads.push(path);return {error:failUpload};},remove:async paths=>removed.push(...paths)};
    }},
    from(table){
      assert.equal(table,'footer_publico');
      return {select(){return this;},eq(){return this;},single:async()=>({data:old}),
        update(row){writes.push(row);return this;},maybeSingle:async()=>({data:conflict?null:writes.at(-1)})};
    }
  };
  const deps={Deno:{serve:fn=>handler=fn,env:{get:()=> 'mock'}},createClient:(_url,_key,opt)=>opt?user:admin,
    QUOTE_COPY_STORAGE:{},HOME_COPY:{},DESTINATION_COPY:{},HOTEL_COPY_STORAGE:{},PROMOTIONS_COPY:{},CIRCUITS_COPY:{},
    FOOTER_DEFAULTS,footerError,translatedFields,pdfError,COPY_LANGUAGES,
    fetch:async(_url,{body})=>{
      const {textos}=JSON.parse(body);batches.push(textos);
      return Response.json({ok:true,traducciones:Object.fromEntries(COPY_LANGUAGES.map(lang=>[lang,{footer:{description:lang}}]))});
    }};
  new Function(...Object.keys(deps),code)(...Object.values(deps));
  return {uploads,writes,removed,batches,async save(changes={},file=null){
    const payload=JSON.stringify({accion:'guardar_footer',version:2,config:{...FOOTER_DEFAULTS,...changes}});
    const form=new FormData();form.set('payload',payload);
    if(file)form.set('pdf',file);
    return handler(new Request('https://example.com',{method:'POST',headers:{Authorization:'Bearer test'},body:file?form:payload}));
  }};
}
test('PDF publication uses a new path, keeps the original intact and does not require translation',async()=>{
  const app=server();
  assert.equal((await app.save({},pdf)).status,200);
  assert.match(app.uploads[0],/^aviso-privacidad-[\da-f-]+\.pdf$/);
  assert.equal(app.writes[0].privacy_path,app.uploads[0]);
  assert.equal(app.writes[0].version,3);
  assert.deepEqual(app.batches,[]);
  assert.deepEqual(app.removed,[]);
});
test('only editable copy is translated; an empty social URL stays empty and existing PDF remains linked',async()=>{
  const app=server();
  assert.equal((await app.save({description:'Asesoría personalizada',instagram:'',phone:'1234567'})).status,200);
  assert.deepEqual(app.batches,[{footer:{description:'Asesoría personalizada'}}]);
  assert.equal(app.writes[0].translations.en.description,'en');
  assert.equal(app.writes[0].config.instagram,'');
  assert.equal(app.writes[0].privacy_path,'aviso-privacidad.pdf');
});
test('permission, validation and storage errors prevent publication; concurrent changes discard only the new file',async()=>{
  for(const [options,status,changes] of [[{allowed:false},403,{}],[{},400,{terms:'javascript:bad'}],[{failUpload:true},500,{}]]){
    const app=server(options);
    assert.equal((await app.save(changes,pdf)).status,status);
    assert.equal(app.writes.length,0);
  }
  const app=server({conflict:true});
  assert.equal((await app.save({},pdf)).status,409);
  assert.deepEqual(app.removed,app.uploads);
});

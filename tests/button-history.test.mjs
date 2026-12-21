import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source=readFileSync(new URL('../src/app/shared/components/button/button.ts',import.meta.url),'utf8');
const handler=source.slice(source.indexOf('const back='),source.indexOf("element.addEventListener('click'"));
const createHandler=new Function('window',ts.transpile(`${handler}\nreturn back;`,{target:ts.ScriptTarget.ES2022}));

function setup(historyBack){
  const calls=[];
  const button={variant:()=> 'back',historyBack:()=>historyBack,busy:()=>false,disabled:()=>false};
  const click=createHandler.call(button,{history:{back:()=>calls.push('history')}});
  const event={preventDefault:()=>calls.push('prevent'),stopImmediatePropagation:()=>calls.push('stop')};
  return {click,event,calls};
}

test('explicit catalog navigation is not intercepted by back button styling',()=>{
  const {click,event,calls}=setup(false);
  click(event);
  assert.deepEqual(calls,[]);
});

test('ordinary back buttons retain history navigation',()=>{
  const {click,event,calls}=setup(true);
  click(event);
  assert.deepEqual(calls,['prevent','stop','history']);
});

test('public quote catalog link disables history navigation and targets destination hotels',()=>{
  const template=readFileSync(new URL('../src/app/features/quotations/quote-editor/quote-editor.html',import.meta.url),'utf8');
  assert.match(template,/\[historyBack\]="!publicRequest"/);
  assert.match(template,/destinationId \? '\/hoteles\/'\+destinationId : '\/hoteles'/);
});

test('public hotel list and hotel detail links use explicit catalog navigation',()=>{
  const template=readFileSync(new URL('../src/app/features/public/explore/public.html',import.meta.url),'utf8');
  assert.match(template,/@if \(mode === 'hoteles' && id\)\s*\{\s*<a[^>]*\[historyBack\]="false"[^>]*routerLink="\/destinos"/);
  assert.match(template,/\[historyBack\]="false"\s*\[routerLink\]="returnUrl"/);
  assert.match(template,/\[historyBack\]="false"\s*routerLink="\/destinos"\s*\[queryParams\]="\{grupo: destinationGroup\(\)\.key\}"/);
});

test('hotel catalog return resolves direct visits and older destination links',()=>{
  const publicPage=readFileSync(new URL('../src/app/features/public/explore/public.ts',import.meta.url),'utf8');
  const getter=publicPage.slice(publicPage.indexOf('get returnUrl()'),publicPage.indexOf('  hotelFilters='));
  const {get:returnUrl}=Object.getOwnPropertyDescriptor(new Function(`return {${getter}}`)(),'returnUrl');
  const resolve=(previousCatalog, detail, publicPlace)=>returnUrl.call({
    route:{snapshot:{data:{publicPlace},queryParamMap:new URLSearchParams(previousCatalog ? {volver:previousCatalog} : {})}},
    detail:()=>detail,
  });

  assert.equal(resolve('/destinos/19584'),'/hoteles/19584');
  assert.equal(resolve('/hoteles/19584'),'/hoteles/19584');
  assert.equal(resolve(null,{catalogo_destino_id:19584}),'/hoteles/19584');
  assert.equal(resolve('/vista-previa/destinos'),'/hoteles');
  assert.equal(resolve(null,{catalogo_destino_id:19584},{destination:'mazatlan'}),'/hoteles/mazatlan');
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTemplate} from '@angular/compiler';
import ts from 'typescript';
import {QUOTE_COPY,QUOTE_INDIVIDUAL_DEFAULTS,QUOTE_SUMMARY_TRAVELERS,COPY_LIMIT,isSummaryGroup,summaryGroup,validCopyField,validSummaryColor} from '../supabase/functions/_shared/quote-copy.ts';

const path='../src/app/features/configuration/quote-copy-preview/quote-copy-preview';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const signal=initial=>{let value=initial;return Object.assign(()=>value,{set:next=>value=next});};
const input=Object.assign(signal,{required:()=>signal({})});
const source=read(path+'.ts');
const code=ts.transpile(source.slice(source.indexOf('export class')).replace('export class','class'),{target:ts.ScriptTarget.ES2022});

test('inline editing updates the settings draft, normalizes on blur and restores on Escape',()=>{
  const changes=[];
   const Preview=new Function('input','output','signal','model','computed','QUOTE_COPY','QUOTE_INDIVIDUAL_DEFAULTS','QUOTE_SUMMARY_TRAVELERS','COPY_LIMIT','validCopyField','validSummaryColor',
    'isSummaryGroup','summaryGroup','inject','Injector','ThemeService','afterNextRender',`${code};return QuoteCopyPreview;`)(
     input,()=>({emit:value=>changes.push(value)}),signal,signal,fn=>fn,QUOTE_COPY,QUOTE_INDIVIDUAL_DEFAULTS,QUOTE_SUMMARY_TRAVELERS,COPY_LIMIT,validCopyField,validSummaryColor,
    isSummaryGroup,summaryGroup,()=>({}),{},{},({write})=>write(),
  );
  const preview=new Preview();
  const focus=[];
  const slot={querySelector:selector=>({focus:()=>focus.push(selector)})};
  preview.texts.set({cliente:{telefono:'Teléfono de contacto'}});
  preview.edit(slot,'cliente','telefono');
  assert.equal(preview.editing().value,'Teléfono de contacto');
  assert.deepEqual(focus,['textarea']);
  preview.update({},'Another slot');
  preview.update(slot,'Teléfono {numero}');
  let prevented=0;
  const press=key=>preview.onEditorKey({key,preventDefault:()=>prevented++},slot);
  press('Enter');
  assert.equal(preview.editing().value,'Teléfono {numero}');
  press('Escape');
  assert.equal(prevented,2);
  assert.equal(preview.editing(),null);
  assert.deepEqual(focus,['textarea','.copy-trigger']);
  assert.deepEqual(changes.map(change=>change.value),['Teléfono {numero}','Teléfono de contacto']);

  preview.edit(slot,'cliente','telefono');
  preview.update(slot,' Teléfono de oficina ');
  preview.finish(slot);
  assert.deepEqual(changes.at(-1),{group:'cliente',key:'telefono',value:'Teléfono de oficina'});
  assert.equal(preview.editing(),null);
  preview.screen.set(1);
  const group=preview.summaryGroup();
  assert.equal(preview.text(group,'titulo'),QUOTE_COPY.resumen.titulo);
  preview.edit(slot,group,'titulo');
  assert.equal(preview.editing().value,QUOTE_COPY.resumen.titulo);
  preview.update(slot,'');
  preview.finish(slot);
  assert.deepEqual(changes.at(-1),{group,key:'titulo',value:''});
  preview.edit(slot,group,'titulo');
  preview.update(slot,'Encuentra tu estancia');
  preview.finish(slot);
  assert.deepEqual(changes.at(-1),{group:'resumenDestino',key:'titulo',value:'Encuentra tu estancia'});
  preview.setBackground('#204030');
  assert.deepEqual(changes.at(-1),{group:'resumenDestino',key:'fondo',value:'#204030'});
  preview.setBackground('');
  assert.deepEqual(changes.at(-1),{group,key:'fondo',value:''});
  preview.busy.set(true);
  preview.edit(slot,'encabezado','titulo');
  assert.equal(preview.editing(),null);
});

test('settings presents an icon and screen picker; the preview has no real quote controls',()=>{
  const settings=read('../src/app/features/configuration/general-settings/general-settings.html');
  const template=read(path+'.html');
  assert.equal(parseTemplate(template,path+'.html').errors,null);
  assert.match(settings,/<button tpButton icon="edit"[^>]+>Textos/);
   assert.match(settings,/settings-screen-selector[\s\S]*?textScreens[\s\S]*?tp-quote-copy-preview/);
  assert.match(settings,/<tp-quote-copy-preview[^>]+\[screen\]="quoteStep\(\)"\s+\(screenChange\)="selectQuoteStep\(\$event\)"/);
  assert.match(template,/quote-stepper[\s\S]*?quote-workflow[\s\S]*?quote-summary/);
  assert.doesNotMatch(settings,/Vista editable|Próximamente/);
  assert.doesNotMatch(template,/variant="back"|>Individual<|>Comparativa<|>Confirmación</);
   assert.doesNotMatch(template,/<tp-dialog\b|<app-tp-select-search|<app-date-range-filter|<tp-room-picker|routerLink|type="submit"/);
   assert.equal((template.match(/<input\b/g)??[]).length,2);
  assert.match(template,/<textarea[^>]+class="copy-input"[^>]+\(input\)="update\(slot,copyInput.value\)"/);
  assert.match(template,/<button class="copy-target copy-trigger step-label"[^>]*\(click\)="edit\(stepSlot,'pasos',key\)"/);
  assert.match(template,/<button class="step-number"[^>]*\(click\)="screen\.set\(i\)"/);
  assert.doesNotMatch(template,/<tp-icon name="edit"/);
   assert.match(template,/group:'acciones',key:'atras'/);
  assert.match(template,/group:'acciones',key:'continuar'/);
  assert.match(template,/\(click\)="screen\.set\(screen\(\)-1\)"/);
  assert.match(template,/\(click\)="screen\.set\(screen\(\)\+1\)"/);
   assert.match(template,/<details class="extra-copy">/);
  assert.equal((template.match(/<textarea\b/g)??[]).length,1);
});

test('summary count labels are editable while the sample numbers stay fixed',()=>{
  const template=read(path+'.html');
  const summary=template.match(/<aside class="panel quote-summary"[\s\S]*?<\/aside>/)[0];
   assert.match(summary,/<span>2 .*key:'adultos'.* · 1 .*key:'habitacion'/);
   assert.match(summary,/\{count:1,key:'noche'\},\{count:2,key:'noches'\},\{count:1,key:'adulto'\}/);
   assert.match(summary,/<span class="eyebrow"><ng-container \*ngTemplateOutlet="copy;context:\{group,key:'antetitulo'\}"\/><\/span>/);
  assert.match(summary,/context:\{group,key:item.key\}/);
});

test('summary note and WhatsApp labels use the inline editor',()=>{
  const template=read(path+'.html');
  const summary=template.match(/<aside class="panel quote-summary"[\s\S]*?<\/aside>/)[0];
  for(const key of ['nota','preguntaContacto','enlaceWhatsApp']){
    assert.ok(summary.includes(`*ngTemplateOutlet="copy;context:{group,key:'${key}'}"`));
  }
});

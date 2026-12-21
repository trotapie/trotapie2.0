import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTemplate} from '@angular/compiler';
import ts from 'typescript';
import {QUOTE_COPY,QUOTE_INDIVIDUAL_DEFAULTS,QUOTE_SUMMARY_TRAVELERS,isSummaryGroup,summaryGroup,validSummaryColor,copyPlainText} from '../supabase/functions/_shared/quote-copy.ts';

const path='../src/app/features/configuration/quote-copy-preview/quote-copy-preview';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const signal=initial=>{let value=initial;return Object.assign(()=>value,{set:next=>value=next});};
const input=Object.assign(signal,{required:()=>signal({})});
const source=read(path+'.ts');
const code=ts.transpile(source.slice(source.indexOf('export class')).replace('export class','class'),{target:ts.ScriptTarget.ES2022});

test('preview keeps the saved phone, inherited summary and editable background',()=>{
  const changes=[];
   const Preview=new Function('input','output','signal','model','computed','QUOTE_COPY','QUOTE_INDIVIDUAL_DEFAULTS','QUOTE_SUMMARY_TRAVELERS','validSummaryColor',
    'isSummaryGroup','summaryGroup','inject','ThemeService','copyPlainText',`${code};return QuoteCopyPreview;`)(
     input,()=>({emit:value=>changes.push(value)}),signal,signal,fn=>fn,QUOTE_COPY,QUOTE_INDIVIDUAL_DEFAULTS,QUOTE_SUMMARY_TRAVELERS,validSummaryColor,
    isSummaryGroup,summaryGroup,()=>({}),{},copyPlainText,
  );
  const preview=new Preview();
  preview.texts.set({cliente:{telefono:'Teléfono de contacto'}});
  assert.equal(preview.text('cliente','telefono'),'Teléfono de contacto');
  preview.screen.set(1);
  const group=preview.summaryGroup();
  assert.equal(preview.text(group,'titulo'),QUOTE_COPY.resumen.titulo);
  preview.texts.set({[group]:{titulo:''}});
  assert.equal(preview.text(group,'titulo'),'');
  preview.setBackground('#204030');
  assert.deepEqual(changes.at(-1),{group:'resumenDestino',key:'fondo',value:'#204030'});
  preview.setBackground('');
  assert.deepEqual(changes.at(-1),{group,key:'fondo',value:''});
  preview.busy.set(true);
  preview.setBackground('#ffffff');
  assert.equal(changes.length,2);
});

test('the shared side panel only emits a valid draft on Apply and restores focus',()=>{
  const source=read('../src/app/shared/components/text-editor-panel/text-editor-panel.ts');
  const methods=source.slice(source.indexOf('  close()'));
  const Panel=new Function('afterNextRender',ts.transpile(`class Panel {${methods}\nreturn Panel;`,{target:ts.ScriptTarget.ES2022}))(fn=>fn());
  const changes=[];
  let focused=false;
  const trigger={nativeElement:{focus:()=>focused=true}};
  let restored=false;
  const field={trigger,restoreScroll:()=>restored=true,applied:{emit:value=>changes.push(value)}};
  const session={active:signal(field),draft:signal('  Nuevo título  ')};
  const panel=Object.assign(new Panel(),{session,valid:signal(false),closing:signal(false)});
  panel.apply();
  assert.equal(session.active(),field);
  panel.close();
  assert.ok(panel.closing());
  panel.finishClose();
  assert.deepEqual(changes,[]);
  assert.ok(focused);
  assert.ok(restored);
  session.active.set(field);
  panel.valid.set(true);
  panel.apply();
  panel.apply();
  panel.finishClose();
  assert.deepEqual(changes,['Nuevo título']);
  assert.equal(session.active(),null);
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
  assert.match(template,/<tp-inline-copy[^>]*\(valueChanged\)="textChanged.emit\(\{group,key,value:\$event\}\)"/);
  assert.match(template,/copy;context:\{group:'pasos',key\}/);
  assert.match(template,/<button class="step-number"[^>]*\(click\)="screen\.set\(i\)"/);
  assert.doesNotMatch(template,/<tp-icon name="edit"/);
   assert.match(template,/group:'acciones',key:'atras'/);
  assert.match(template,/group:'acciones',key:'continuar'/);
  assert.match(template,/\(click\)="screen\.set\(screen\(\)-1\)"/);
  assert.match(template,/\(click\)="screen\.set\(screen\(\)\+1\)"/);
   assert.match(template,/<details class="extra-copy">/);
  assert.doesNotMatch(template,/<textarea\b/);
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

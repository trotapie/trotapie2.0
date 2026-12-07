import {ImagePreview} from '../image-preview/image-preview';
import {TpMultiselectComponent} from '../tp-multiselect/tp-multiselect.component';
import {HotelDestinationSelect} from '../hotel-destination-select/hotel-destination-select';
import {changeSnapshot} from '../../../core/utils/change-snapshot';
import {Component,computed,input,output,signal,effect} from '@angular/core';import {FormsModule} from '@angular/forms';import type {FieldDefinition} from '../../models/resource-definition';import {Button} from '../button/button';
import {TpInputComponent} from '../tp-input/tp-input.component';
import {TpTextareaComponent} from '../tp-textarea/tp-textarea.component';
import {TpSelectSearchComponent} from '../tp-select-search/tp-select-search.component';
import {CustomSwitchComponent} from '../custom-switch/custom-switch.component';
import {LocationEditor} from '../location-editor/location-editor';
import {SvgPathIcon} from '../svg-path-icon/svg-path-icon';
import {parseSvgPathIcon} from '../../utils/svg-path-icon';
import {RichTextEditor} from '../rich-text-editor/rich-text-editor';
import {Dialog} from '../dialog/dialog';
@Component({selector:'tp-resource-form',imports:[TpMultiselectComponent,LocationEditor,HotelDestinationSelect,ImagePreview,FormsModule,Button,TpInputComponent,TpTextareaComponent,TpSelectSearchComponent,CustomSwitchComponent,SvgPathIcon,RichTextEditor,Dialog],templateUrl:'./resource-form.html',styleUrl:'./resource-form.scss'})
export class ResourceForm {preview=signal<{url:string;title:string}|null>(null);submitLabel=input('Guardar cambios');busyLabel=input('Guardando…');fields=input<FieldDefinition[]>([]);value=input<Record<string,any>>({});editing=input(false);busy=input(false);disabled=input(false);saved=output<Record<string,any>>();cancelled=output<void>();model=signal<Record<string,any>>({});constructor(){effect(()=>this.model.set(structuredClone(this.value())));}set(key:string,value:any){this.model.update(m=>({...m,[key]:value}));}
 hasChanges(){return !this.disabled()&&changeSnapshot(this.value())!==changeSnapshot(this.model());}
 visible(field:FieldDefinition){return !field.visibleWhen||String(this.model()[field.visibleWhen.key])===String(field.visibleWhen.value);}
 readonly selectionPreviewKey=signal<string|null>(null);
 readonly selectionPreview=computed(()=>{
   const key=this.selectionPreviewKey();
   const field=this.fields().find(field=>field.key===key);
   if(!field?.selectionPreview)return null;
   const draft=this.model();
   const values=draft[field.key];
   const {title,nameKey}=field.selectionPreview;
   const name=String(draft[nameKey]??'').trim();
   const labels=new Map(field.options?.map(option=>[String(option.value),option.label]));
   const items=Array.from(new Set(Array.isArray(values)?values.map(String):[]),value=>({
     value,
     label:labels.get(value)??`Opción no disponible (#${value})`,
   }));
   return {title:name?`${title} para ${name}`:title,items,required:field.required};
 });
 removePreviewSelection(value:string,event:MouseEvent){
   const key=this.selectionPreviewKey();
   if(!key||this.disabled()||this.busy())return;
   const values=this.model()[key];
   if(!Array.isArray(values))return;

   const button=event.currentTarget as HTMLButtonElement;
   const row=button.closest('li');
   const nextButton=row?.nextElementSibling?.querySelector('button')
     ??row?.previousElementSibling?.querySelector('button');
   (nextButton??button.closest('dialog')?.querySelector<HTMLButtonElement>('[data-close-selection]'))?.focus();
   this.set(key,values.filter(item=>String(item)!==value));
 }
 readonly svgPreviews=computed(()=>new Map(this.fields().filter(field=>field.svgPreview&&this.visible(field))
   .map(field=>[field.key,parseSvgPathIcon(this.model()[field.key])] as const)));
  readonly invalidSvg=computed(()=>[...this.svgPreviews()].some(([key,icon])=>!icon&&String(this.model()[key]??'').trim()!==''));
  private static nextId=0;
  private readonly svgPrefix=`resource-svg-${ResourceForm.nextId++}`;
  svgPopoverId(key:string){return `${this.svgPrefix}-${key}`;}
  singleLineSvg(value:unknown){return String(value??'').replace(/[\r\n]+/g,' ');}
  pasteSvg(event:ClipboardEvent){
    const text=event.clipboardData?.getData('text/plain')??'';
    if(!/[\r\n]/.test(text)||!(event.target instanceof HTMLInputElement))return;
    event.preventDefault();
    event.target.setRangeText(this.singleLineSvg(text),event.target.selectionStart??0,event.target.selectionEnd??0,'end');
    event.target.dispatchEvent(new Event('input',{bubbles:true}));
  }
 previewRequested=output<string>();
}



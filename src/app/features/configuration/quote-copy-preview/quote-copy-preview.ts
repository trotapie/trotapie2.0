import {afterNextRender, Component, computed, inject, Injector, input, model, output, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {Button} from '../../../shared/components/button/button';
import {Icon} from '../../../shared/components/icon/icon';
import {ThemeService} from '../../../core/services/theme.service';
import {COPY_LIMIT, isSummaryGroup, QUOTE_COPY, QUOTE_INDIVIDUAL_DEFAULTS, QUOTE_SUMMARY_TRAVELERS, summaryGroup, validCopyField, validSummaryColor, type CopyBlock} from '../../../../../supabase/functions/_shared/quote-copy';
import {defaultSummaryColors, quoteSummaryColors} from '../../quotations/models/quote-summary-colors';

@Component({
  selector:'tp-quote-copy-preview',
  imports:[NgTemplateOutlet, Button, Icon],
  templateUrl:'./quote-copy-preview.html',
  styleUrls:[
    '../../quotations/quote-editor/quote-editor.scss',
    '../../quotations/components/traveler-picker/traveler-picker.scss',
    './quote-copy-preview.scss',
  ],
})
export class QuoteCopyPreview {
  readonly texts = input.required<CopyBlock>();
  readonly busy = input(false);
  readonly textChanged = output<{group:string;key:string;value:string}>();
  readonly screen = model(0);
  readonly roomsExpanded = signal(false);
  readonly editing = signal<{slot:HTMLElement;group:string;key:string;previous:string;value:string}|null>(null);
  readonly limit = COPY_LIMIT;
  readonly valid = validCopyField;
  readonly validColor = validSummaryColor;
  readonly summaryGroup = computed(()=>summaryGroup(this.screen()));
  readonly summaryFields = computed(()=>this.texts()[this.summaryGroup()]);
  private readonly theme = inject(ThemeService);
  readonly defaultColors = computed(()=>defaultSummaryColors(this.theme.dark()));
  readonly colors = computed(()=>quoteSummaryColors(this.summaryFields(),this.theme.dark()));
  private readonly injector = inject(Injector);
  private readonly defaults: CopyBlock = QUOTE_COPY;
  private readonly individualDefaults: CopyBlock = QUOTE_INDIVIDUAL_DEFAULTS;

  text(group:string,key:string):string{
    if(isSummaryGroup(group))return this.texts()[group]?.[key]?.trim() || this.placeholder(group,key);
    return this.texts()[group]?.[key] ?? this.individualDefaults[group]?.[key] ?? this.defaults[group][key];
  }

  placeholder(group:string,key:string){
    if(!isSummaryGroup(group))return '';
    return this.texts()['resumen']?.[key] || this.defaults['resumen'][key] || QUOTE_SUMMARY_TRAVELERS[key];
  }

  setBackground(value:string){
    if(!this.busy())this.textChanged.emit({group:this.summaryGroup(),key:'fondo',value});
  }

  edit(slot:HTMLElement,group:string,key:string){
    if(this.busy())return;
    const value=isSummaryGroup(group) ? this.texts()[group]?.[key] ?? '' : this.text(group,key);
    this.editing.set({slot,group,key,previous:value,value});
    afterNextRender({write:()=>slot.querySelector('textarea')?.focus()},{injector:this.injector});
  }

  update(slot:HTMLElement,value:string){
    const field=this.editing();
    if(!field||field.slot!==slot||this.busy())return;
    this.editing.set({...field,value});
    this.textChanged.emit({group:field.group,key:field.key,value});
  }

  finish(slot:HTMLElement,restoreFocus=false,cancel=false){
    const field=this.editing();
    if(!field||field.slot!==slot)return;
    this.editing.set(null);
    const value=cancel?field.previous:this.valid(field.group,field.key,field.value)?field.value.trim():field.value;
    if(!this.busy()&&value!==field.value)this.textChanged.emit({group:field.group,key:field.key,value});
    if(restoreFocus)afterNextRender({write:()=>slot.querySelector<HTMLButtonElement>('.copy-trigger')?.focus()},{injector:this.injector});
  }

  onEditorKey(event:KeyboardEvent,slot:HTMLElement){
    if(event.isComposing||!(event.key==='Escape'||event.key==='Enter'&&!event.shiftKey))return;
    event.preventDefault();
    const field=this.editing();
    if(event.key==='Escape'||(field&&this.valid(field.group,field.key,field.value))){
      this.finish(slot,true,event.key==='Escape');
    }
  }
}

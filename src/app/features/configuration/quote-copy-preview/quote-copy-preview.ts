import {Component, computed, inject, input, model, output, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {Button} from '../../../shared/components/button/button';
import {Icon} from '../../../shared/components/icon/icon';
import {CopyContent,copyPlainText} from '../../../shared/components/text-editor-panel/copy-content';
import {InlineCopy} from '../inline-copy/inline-copy';
import {ThemeService} from '../../../core/services/theme.service';
import {isSummaryGroup, QUOTE_COPY, QUOTE_INDIVIDUAL_DEFAULTS, QUOTE_SUMMARY_TRAVELERS, summaryGroup, validSummaryColor, type CopyBlock} from '../../../../../supabase/functions/_shared/quote-copy';
import {defaultSummaryColors, quoteSummaryColors} from '../../quotations/models/quote-summary-colors';

@Component({
  selector:'tp-quote-copy-preview',
  imports:[NgTemplateOutlet, Button, Icon, InlineCopy, CopyContent],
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
  readonly plain = copyPlainText;
  readonly validColor = validSummaryColor;
  readonly summaryGroup = computed(()=>summaryGroup(this.screen()));
  readonly summaryFields = computed(()=>this.texts()[this.summaryGroup()]);
  private readonly theme = inject(ThemeService);
  readonly defaultColors = computed(()=>defaultSummaryColors(this.theme.dark()));
  readonly colors = computed(()=>quoteSummaryColors(this.summaryFields(),this.theme.dark()));
  private readonly defaults: CopyBlock = QUOTE_COPY;
  private readonly individualDefaults: CopyBlock = QUOTE_INDIVIDUAL_DEFAULTS;

  text(group:string,key:string):string{
    if(isSummaryGroup(group))return this.texts()[group]?.[key] ?? this.placeholder(group,key);
    return this.texts()[group]?.[key] ?? this.individualDefaults[group]?.[key] ?? this.defaults[group][key];
  }

  placeholder(group:string,key:string){
    if(!isSummaryGroup(group))return '';
    return this.texts()['resumen']?.[key] ?? this.defaults['resumen'][key] ?? QUOTE_SUMMARY_TRAVELERS[key];
  }

  setBackground(value:string){
    if(!this.busy())this.textChanged.emit({group:this.summaryGroup(),key:'fondo',value});
  }
}
